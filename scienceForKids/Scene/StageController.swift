import ARKit
import AVFoundation
import Combine
import RealityKit
import SwiftUI

enum StageMode: String, Hashable {
    case virtual
    case ar
}

enum ARPhase: Equatable {
    case unsupported
    case cameraDenied
    case scanning
    case ready
    case placed
}

/// Owns the RealityKit view for one stage: the orbiting virtual camera in 3D mode,
/// and surface finding, placement and manipulation in AR mode.
@MainActor
final class StageController: NSObject, ObservableObject {
    @Published var mode: StageMode
    @Published private(set) var arPhase: ARPhase = .scanning
    @Published private(set) var selectedBodyID: String?

    let stage: Stage
    /// Shifts the subject up the screen to leave room for bottom panels (3D mode).
    var verticalBias: Float = 0.12
    /// Called every frame in 3D, after the stage has moved and before the camera does.
    var onTick: ((Float) -> Void)?
    /// False for a scene that directs its own camera: dragging, pinching and tapping do nothing.
    var gesturesEnabled = true

    private weak var view: ARView?
    private var updateSubscription: (any Cancellable)?

    // Virtual camera
    private let camera = PerspectiveCamera()
    private var pose: CameraPose
    private var targetPose: CameraPose
    private weak var focusEntity: Entity?
    private var focusOffset = SIMD3<Float>.zero
    private var lastFocusPoint = SIMD3<Float>.zero
    /// While a planet is selected the camera keeps the Sun behind it, so the day side stays in view.
    private var sunRelative = false
    /// When set, the camera keeps its back to open space and faces this entity instead (the Space Station over Earth).
    private weak var awayFrom: Entity?
    private var yawBase: Float = 0

    // AR placement
    private let holder = Entity()
    private var reticle: AnchorEntity?
    private var placementAnchor: AnchorEntity?
    private var lastHit: simd_float4x4?
    private var arYaw: Float = 0
    private var arScale: Float = 1
    private var appear: Float = 1
    private var pinchStart: Float = 1

    static var arSupported: Bool {
        #if targetEnvironment(simulator)
        return false
        #else
        return ARWorldTrackingConfiguration.isSupported
        #endif
    }

    init(stage: Stage, mode: StageMode = .virtual) {
        self.stage = stage
        self.mode = mode
        self.pose = stage.defaultPose
        self.targetPose = stage.defaultPose
        super.init()
    }

    // MARK: View lifecycle

    func makeView() -> ARView {
        updateSubscription?.cancel()
        let arView: ARView
        switch mode {
        case .virtual:
            arView = makeVirtualView()
        case .ar:
            arView = makeARView()
        }
        addGestures(to: arView)
        updateSubscription = arView.scene.subscribe(to: SceneEvents.Update.self) { [weak self] event in
            MainActor.assumeIsolated { self?.tick(dt: Float(event.deltaTime)) }
        }
        view = arView
        return arView
    }

    func teardown(_ arView: ARView) {
        arView.session.pause()
        if arView === view {
            updateSubscription?.cancel()
            updateSubscription = nil
            view = nil
        }
    }

    private func makeVirtualView() -> ARView {
        let arView = ARView(frame: .zero, cameraMode: .nonAR, automaticallyConfigureSession: false)
        arView.environment.background = .color(.black)
        arView.renderOptions = [.disableMotionBlur, .disableDepthOfField, .disableGroundingShadows,
                                .disableCameraGrain, .disableAREnvironmentLighting, .disablePersonOcclusion]

        let anchor = AnchorEntity(world: .zero)
        anchor.addChild(SceneAssets.starfield())
        camera.camera = PerspectiveCameraComponent(near: 0.005, far: 120, fieldOfViewInDegrees: 60)
        anchor.addChild(camera)

        stage.root.transform = .identity
        anchor.addChild(stage.root)
        arView.scene.addAnchor(anchor)

        pose = targetPose
        pose.distance = targetPose.distance * 1.6   // gentle fly-in
        return arView
    }

    private func makeARView() -> ARView {
        stage.root.removeFromParent()
        guard StageController.arSupported else {
            arPhase = .unsupported
            let arView = ARView(frame: .zero, cameraMode: .nonAR, automaticallyConfigureSession: false)
            arView.environment.background = .color(.black)
            return arView
        }
        if AVCaptureDevice.authorizationStatus(for: .video) == .denied {
            arPhase = .cameraDenied
        } else {
            arPhase = .scanning
        }

        let arView = ARView(frame: .zero, cameraMode: .ar, automaticallyConfigureSession: false)
        arView.renderOptions.insert(.disableGroundingShadows)
        arView.renderOptions.insert(.disableMotionBlur)
        arView.renderOptions.insert(.disableDepthOfField)

        let configuration = ARWorldTrackingConfiguration()
        configuration.planeDetection = [.horizontal]
        configuration.environmentTexturing = .none
        configuration.isLightEstimationEnabled = false
        if ARWorldTrackingConfiguration.supportsFrameSemantics(.personSegmentationWithDepth) {
            configuration.frameSemantics.insert(.personSegmentationWithDepth)
        }
        if ARWorldTrackingConfiguration.supportsSceneReconstruction(.mesh) {
            configuration.sceneReconstruction = .mesh
            arView.environment.sceneUnderstanding.options.insert(.occlusion)
        }
        arView.session.run(configuration, options: [.resetTracking, .removeExistingAnchors])

        let coaching = ARCoachingOverlayView()
        coaching.session = arView.session
        coaching.goal = .horizontalPlane
        coaching.activatesAutomatically = true
        coaching.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        coaching.frame = arView.bounds
        arView.addSubview(coaching)

        let reticle = AnchorEntity(world: .zero)
        reticle.addChild(StageController.makeReticle())
        reticle.isEnabled = false
        arView.scene.addAnchor(reticle)
        self.reticle = reticle
        placementAnchor = nil
        lastHit = nil
        return arView
    }

    private static func makeReticle() -> Entity {
        let entity = Entity()
        let ring = ModelEntity(mesh: SceneAssets.annulus(inner: 0.085, outer: 0.1, segments: 72),
                               materials: [SceneAssets.glow(UIColor(red: 1, green: 0.8, blue: 0.35, alpha: 1))])
        let halo = ModelEntity(mesh: SceneAssets.annulus(inner: 0.0, outer: 0.085, segments: 72),
                               materials: [SceneAssets.glow(UIColor(red: 1, green: 0.75, blue: 0.3, alpha: 1), alpha: 0.18)])
        let dot = ModelEntity(mesh: SceneAssets.annulus(inner: 0, outer: 0.012, segments: 32),
                              materials: [SceneAssets.glow(.white)])
        dot.position.y = 0.001
        ring.position.y = 0.001
        entity.addChild(halo)
        entity.addChild(ring)
        entity.addChild(dot)
        return entity
    }

    // MARK: Selection & camera

    /// Select a body (nil clears). In 3D mode the camera glides over to it.
    func select(_ id: String?) {
        selectedBodyID = id
        let previous = currentFocusPoint()
        let effectiveYaw = yawBase + pose.yaw
        if let id, let focus = stage.focus(for: id) {
            focusEntity = focus.entity
            targetPose.distance = focus.distance
            sunRelative = id != "sun" && stage.sun != nil
            awayFrom = focus.awayFrom
            yawBase = sunRelative ? sunYaw() : 0
            pose.yaw = StageController.wrap(effectiveYaw - yawBase)
            targetPose.yaw = sunRelative ? focus.yaw : pose.yaw
            targetPose.pitch = sunRelative ? focus.pitch : targetPose.pitch
        } else {
            focusEntity = nil
            sunRelative = false
            yawBase = 0
            pose.yaw = effectiveYaw
            targetPose.yaw = effectiveYaw
            targetPose.pitch = stage.defaultPose.pitch
            targetPose.distance = stage.defaultPose.distance
        }
        focusOffset = previous - rawFocusPoint()
    }

    /// Look at an arbitrary entity without marking anything as selected.
    func follow(_ entity: Entity?, distance: Float) {
        let previous = currentFocusPoint()
        pose.yaw += yawBase
        targetPose.yaw += yawBase
        yawBase = 0
        sunRelative = false
        focusEntity = entity
        targetPose.distance = distance
        focusOffset = previous - rawFocusPoint()
    }

    func setPose(yaw: Float? = nil, pitch: Float? = nil, distance: Float? = nil) {
        if let yaw {
            // Take the short way round.
            var delta = (yaw - targetPose.yaw).truncatingRemainder(dividingBy: 2 * .pi)
            if delta > .pi { delta -= 2 * .pi }
            if delta < -.pi { delta += 2 * .pi }
            targetPose.yaw += delta
        }
        if let pitch { targetPose.pitch = pitch }
        if let distance { targetPose.distance = distance }
    }

    /// Jump straight to the pose asked for, instead of gliding there: for a cut from one scene to another.
    func snapPose() {
        pose = targetPose
        focusOffset = .zero
    }

    func resetCamera() {
        select(nil)
        setPose(yaw: stage.defaultPose.yaw, pitch: stage.defaultPose.pitch, distance: stage.defaultPose.distance)
    }

    private func rawFocusPoint() -> SIMD3<Float> {
        focusEntity?.position(relativeTo: nil) ?? .zero
    }

    private func currentFocusPoint() -> SIMD3<Float> { lastFocusPoint }

    /// Yaw that puts the camera on the line from the focused body towards the Sun (or straight away from `awayFrom`).
    private func sunYaw() -> Float {
        guard let sun = stage.sun else { return 0 }
        if let awayFrom {
            let outward = rawFocusPoint() - awayFrom.position(relativeTo: nil)
            return atan2(outward.x, outward.z)
        }
        let toSun = sun.root.position(relativeTo: nil) - rawFocusPoint()
        return atan2(toSun.x, toSun.z)
    }

    private static func wrap(_ angle: Float) -> Float {
        var a = angle.truncatingRemainder(dividingBy: 2 * .pi)
        if a > .pi { a -= 2 * .pi }
        if a < -.pi { a += 2 * .pi }
        return a
    }

    // MARK: AR placement

    func placeInAR() {
        guard mode == .ar, arPhase == .ready, let hit = lastHit, let view else { return }
        let anchor = ARAnchor(name: "stage", transform: hit)
        view.session.add(anchor: anchor)
        let entity = AnchorEntity(anchor: anchor)
        arYaw = 0
        arScale = stage.arScale
        appear = 0
        holder.transform = .identity
        holder.scale = SIMD3(repeating: 0.001)
        stage.root.transform = .identity
        holder.addChild(stage.root)
        entity.addChild(holder)
        view.scene.addAnchor(entity)
        placementAnchor = entity
        reticle?.isEnabled = false
        arPhase = .placed
        UIImpactFeedbackGenerator(style: .medium).impactOccurred()
    }

    /// Pick the model back up so it can be put somewhere else.
    func repositionInAR() {
        guard mode == .ar, arPhase == .placed, let view else { return }
        if let placementAnchor {
            if let anchor = view.session.currentFrame?.anchors.first(where: { $0.identifier == placementAnchor.anchorIdentifier }) {
                view.session.remove(anchor: anchor)
            }
            view.scene.removeAnchor(placementAnchor)
        }
        stage.root.removeFromParent()
        placementAnchor = nil
        lastHit = nil
        arPhase = .scanning
    }

    // MARK: Frame loop

    private func tick(dt: Float) {
        guard let view else { return }
        let dt = min(dt, 0.1)
        stage.update(dt: dt)

        switch mode {
        case .virtual:
            onTick?(dt)
            updateVirtualCamera(dt: dt)
            stage.frame(camera: camera.transform, labelReference: stage.defaultPose.distance,
                        labelScale: stage.defaultPose.distance / Stage.labelDistance)
        case .ar:
            guard arPhase != .unsupported else { return }
            if arPhase == .cameraDenied {
                if AVCaptureDevice.authorizationStatus(for: .video) == .authorized { arPhase = .scanning }
                return
            }
            if arPhase == .placed {
                appear = min(appear + dt / 0.9, 1)
                let eased = 1 - pow(1 - appear, 3)
                let scale = arScale * max(eased, 0.001)
                holder.scale = SIMD3(repeating: scale)
                holder.position = SIMD3(0, stage.arLift * scale / stage.arScale, 0)
                holder.orientation = simd_quatf(angle: arYaw, axis: SIMD3(0, 1, 0))
                stage.frame(camera: view.cameraTransform, labelReference: 1.1, labelScale: 1)
            } else {
                updateReticle(in: view)
            }
        }
    }

    private func updateReticle(in view: ARView) {
        let centre = CGPoint(x: view.bounds.midX, y: view.bounds.midY)
        let hit = view.raycast(from: centre, allowing: .existingPlaneGeometry, alignment: .horizontal).first
            ?? view.raycast(from: centre, allowing: .estimatedPlane, alignment: .horizontal).first
        if let hit {
            lastHit = hit.worldTransform
            reticle?.isEnabled = true
            reticle?.setTransformMatrix(hit.worldTransform, relativeTo: nil)
            if arPhase != .ready { arPhase = .ready }
        } else {
            reticle?.isEnabled = false
            if arPhase != .scanning { arPhase = .scanning }
        }
    }

    private func updateVirtualCamera(dt: Float) {
        let k = 1 - exp(-dt * 5)
        pose.yaw += (targetPose.yaw - pose.yaw) * k
        pose.pitch += (targetPose.pitch - pose.pitch) * k
        pose.distance += (targetPose.distance - pose.distance) * k
        focusOffset *= (1 - k)

        let focus = rawFocusPoint() + focusOffset
        lastFocusPoint = focus
        if sunRelative { yawBase = sunYaw() }
        let yaw = yawBase + pose.yaw
        let direction = SIMD3(cos(pose.pitch) * sin(yaw), sin(pose.pitch), cos(pose.pitch) * cos(yaw))
        let position = focus + direction * pose.distance
        camera.look(at: focus, from: position, upVector: SIMD3(0, 1, 0), relativeTo: nil)
        let up = camera.orientation.act(SIMD3(0, 1, 0))
        camera.position -= up * pose.distance * verticalBias
    }

    // MARK: Gestures

    private func addGestures(to arView: ARView) {
        let pan = UIPanGestureRecognizer(target: self, action: #selector(handlePan(_:)))
        pan.maximumNumberOfTouches = 1
        let pinch = UIPinchGestureRecognizer(target: self, action: #selector(handlePinch(_:)))
        let doubleTap = UITapGestureRecognizer(target: self, action: #selector(handleDoubleTap(_:)))
        doubleTap.numberOfTapsRequired = 2
        let tap = UITapGestureRecognizer(target: self, action: #selector(handleTap(_:)))
        tap.require(toFail: doubleTap)
        [pan, pinch, doubleTap, tap].forEach { arView.addGestureRecognizer($0) }
    }

    @objc private func handlePan(_ gesture: UIPanGestureRecognizer) {
        guard gesturesEnabled else { return }
        let delta = gesture.translation(in: gesture.view)
        gesture.setTranslation(.zero, in: gesture.view)
        switch mode {
        case .virtual:
            targetPose.yaw -= Float(delta.x) * 0.008
            targetPose.pitch = min(max(targetPose.pitch + Float(delta.y) * 0.006, -1.45), 1.45)
        case .ar:
            guard arPhase == .placed else { return }
            arYaw += Float(delta.x) * 0.008
        }
    }

    @objc private func handlePinch(_ gesture: UIPinchGestureRecognizer) {
        guard gesturesEnabled else { return }
        switch mode {
        case .virtual:
            if gesture.state == .began { pinchStart = targetPose.distance }
            let distance = pinchStart / Float(gesture.scale)
            targetPose.distance = min(max(distance, stage.distanceRange.lowerBound), stage.distanceRange.upperBound)
        case .ar:
            guard arPhase == .placed else { return }
            if gesture.state == .began { pinchStart = arScale }
            arScale = min(max(pinchStart * Float(gesture.scale), 0.12), 4)
        }
    }

    @objc private func handleDoubleTap(_ gesture: UITapGestureRecognizer) {
        if mode == .virtual && gesturesEnabled { resetCamera() }
    }

    @objc private func handleTap(_ gesture: UITapGestureRecognizer) {
        guard let view, gesturesEnabled else { return }
        if mode == .ar && arPhase != .placed {
            placeInAR()
            return
        }
        let point = gesture.location(in: view)
        var entity = view.entity(at: point)
        while let current = entity {
            if let tag = current.components[BodyTag.self] {
                if stage.focus(for: tag.id) != nil {
                    UISelectionFeedbackGenerator().selectionChanged()
                    select(tag.id)
                }
                return
            }
            entity = current.parent
        }
    }
}

/// SwiftUI host for a `StageController`. Give it `.id(controller.mode)` so that
/// switching between 3D and AR builds a fresh view.
struct StageView: UIViewRepresentable {
    let controller: StageController

    func makeCoordinator() -> StageController { controller }
    func makeUIView(context: Context) -> ARView { controller.makeView() }
    func updateUIView(_ uiView: ARView, context: Context) {}

    static func dismantleUIView(_ uiView: ARView, coordinator: StageController) {
        coordinator.teardown(uiView)
    }
}
