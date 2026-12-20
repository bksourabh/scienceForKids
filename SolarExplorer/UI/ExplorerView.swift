import SwiftUI

/// The whole solar system, in AR or with the free 3D camera.
struct ExplorerView: View {
    @StateObject private var controller: StageController
    @State private var isPaused = false
    @State private var speed = 1.0
    @State private var showLabels = true
    @State private var showOrbits = true

    private var stage: SolarSystemStage { controller.stage as! SolarSystemStage }

    init(mode: StageMode) {
        _controller = StateObject(wrappedValue: StageController(stage: SolarSystemStage(), mode: mode))
    }

    private var selected: CelestialBody? {
        CelestialBody.all.first { $0.id == controller.selectedBodyID }
    }

    var body: some View {
        ZStack {
            Color.black.ignoresSafeArea()
            StageView(controller: controller)
                .id(controller.mode)
                .ignoresSafeArea()

            VStack(spacing: 12) {
                StageTopBar(title: "Explore", controller: controller) {
                    settingsMenu
                }
                if controller.mode == .ar && controller.arPhase == .placed {
                    ARGuidance(controller: controller)
                }
                Spacer(minLength: 0)
                if controller.mode == .ar && controller.arPhase != .placed {
                    ARGuidance(controller: controller)
                    Spacer(minLength: 0)
                }
                if controller.isContentVisible {
                    if let selected {
                        BodyCard(body_: selected) { controller.select(nil) }
                            .padding(.horizontal, 12)
                            .transition(.move(edge: .bottom).combined(with: .opacity))
                    }
                    bodyPicker
                }
            }
            .animation(.spring(duration: 0.4), value: controller.selectedBodyID)
            .animation(.easeInOut(duration: 0.3), value: controller.arPhase)
        }
        .onChange(of: controller.selectedBodyID, initial: true) { _, id in
            controller.verticalBias = id == nil ? 0.04 : 0.2
            stage.isCloseUp = id != nil && controller.mode == .virtual
            stage.selectedID = id
            if let selected { Narrator.shared.say(selected.narration) } else { Narrator.shared.stop() }
        }
        .onDisappear { Narrator.shared.stop() }
        .onChange(of: controller.mode) { _, mode in
            stage.isCloseUp = controller.selectedBodyID != nil && mode == .virtual
        }
        .onChange(of: isPaused) { _, value in stage.isPaused = value }
        .onChange(of: speed) { _, value in stage.yearsPerSecond = value / 24 }
        .onChange(of: showLabels) { _, value in stage.showLabels = value }
        .onChange(of: showOrbits) { _, value in stage.showOrbits = value }
        .statusBarHidden()
        .onAppear {
            if let id = UserDefaults.standard.string(forKey: "startBody") { controller.select(id) }
        }
    }

    private var settingsMenu: some View {
        HStack(spacing: 8) {
            CircleButton(symbol: isPaused ? "play.fill" : "pause.fill", label: isPaused ? "Play" : "Pause") {
                isPaused.toggle()
            }
            Menu {
                Picker("Speed", selection: $speed) {
                    Text("Slow").tag(0.25)
                    Text("Normal").tag(1.0)
                    Text("Fast").tag(4.0)
                    Text("Super fast").tag(16.0)
                }
                Toggle("Planet names", isOn: $showLabels)
                Toggle("Orbit paths", isOn: $showOrbits)
            } label: {
                Image(systemName: "slider.horizontal.3")
                    .font(.system(size: 17, weight: .semibold))
                    .foregroundStyle(.white)
                    .frame(width: 44, height: 44)
                    .background {
                        Circle().fill(.ultraThinMaterial)
                            .overlay(Circle().fill(Theme.deep.opacity(0.4)))
                            .overlay(Circle().strokeBorder(.white.opacity(0.14), lineWidth: 1))
                    }
            }
            .accessibilityLabel("View options")
        }
    }

    private var bodyPicker: some View {
        ScrollViewReader { proxy in
            ScrollView(.horizontal) {
                HStack(spacing: 8) {
                    ForEach(CelestialBody.all) { body in
                        let isSelected = controller.selectedBodyID == body.id
                        Button {
                            controller.select(isSelected ? nil : body.id)
                        } label: {
                            HStack(spacing: 7) {
                                if let symbol = body.symbol {
                                    Image(systemName: symbol)
                                        .font(.system(size: 13, weight: .bold))
                                        .foregroundStyle(isSelected ? Color.black : body.tint)
                                        .frame(width: 20, height: 20)
                                } else {
                                    PlanetOrb(color: body.tint, glow: body.id == "sun")
                                        .frame(width: 20, height: 20)
                                }
                                Text(body.buttonName)
                                    .font(.rounded(15, .bold))
                                    .foregroundStyle(isSelected ? Color.black : Color.white)
                            }
                            .padding(.leading, 9)
                            .padding(.trailing, 14)
                            .frame(height: 44)
                            .background {
                                if isSelected {
                                    Capsule().fill(Theme.sunGradient)
                                } else {
                                    Capsule().fill(.ultraThinMaterial)
                                        .overlay(Capsule().fill(Theme.deep.opacity(0.45)))
                                        .overlay(Capsule().strokeBorder(.white.opacity(0.13), lineWidth: 1))
                                }
                            }
                        }
                        .buttonStyle(.plain)
                        .id(body.id)
                        .accessibilityAddTraits(isSelected ? .isSelected : [])
                    }
                }
                .padding(.horizontal, 14)
            }
            .scrollIndicators(.hidden)
            .padding(.bottom, 6)
            .onChange(of: controller.selectedBodyID) { _, id in
                if let id { withAnimation { proxy.scrollTo(id, anchor: .center) } }
            }
        }
    }
}

private extension CelestialBody {
    /// What the narrator reads from this body's card.
    var narration: String { "\(name)\n\(tagline)\n\(story)" }
}

private struct BodyCard: View {
    let body_: CelestialBody
    let onClose: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(alignment: .top) {
                VStack(alignment: .leading, spacing: 2) {
                    Text(body_.kind.uppercased())
                        .font(.rounded(11, .bold))
                        .kerning(0.8)
                        .foregroundStyle(body_.tint)
                    Text(body_.name)
                        .font(.rounded(26, .heavy))
                    Text(body_.tagline)
                        .font(.rounded(14, .semibold))
                        .foregroundStyle(Theme.secondaryText)
                }
                Spacer()
                NarrationButton(size: 32) { Narrator.shared.say(body_.narration) }
                    .frame(height: 32)
                Button(action: onClose) {
                    Image(systemName: "xmark")
                        .font(.system(size: 13, weight: .bold))
                        .foregroundStyle(.white.opacity(0.8))
                        .frame(width: 32, height: 32)
                        .background(Circle().fill(.white.opacity(0.14)))
                        .frame(width: 44, height: 44, alignment: .topTrailing)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Close")
            }
            Text(body_.story)
                .font(.rounded(14.5))
                .foregroundStyle(.white.opacity(0.88))
                .fixedSize(horizontal: false, vertical: true)
            LazyVGrid(columns: [GridItem(.flexible(), spacing: 8), GridItem(.flexible(), spacing: 8)], spacing: 8) {
                ForEach(body_.facts) { fact in
                    HStack(spacing: 8) {
                        Image(systemName: fact.symbol)
                            .font(.system(size: 13, weight: .semibold))
                            .foregroundStyle(body_.tint)
                            .frame(width: 20)
                        VStack(alignment: .leading, spacing: 0) {
                            Text(fact.label)
                                .font(.rounded(11, .semibold))
                                .foregroundStyle(Theme.secondaryText)
                            Text(fact.value)
                                .font(.rounded(13.5, .bold))
                                .lineLimit(1)
                                .minimumScaleFactor(0.75)
                        }
                        Spacer(minLength: 0)
                    }
                    .padding(.horizontal, 10)
                    .padding(.vertical, 7)
                    .background(RoundedRectangle(cornerRadius: 12, style: .continuous).fill(.white.opacity(0.07)))
                }
            }
        }
        .foregroundStyle(.white)
        .glassPanel()
    }
}
