import SwiftUI

/// Back button, title and the 3D / AR switch shown above every stage.
struct StageTopBar<Trailing: View>: View {
    let title: String
    var subtitle: String?
    @ObservedObject var controller: StageController
    @ViewBuilder var trailing: () -> Trailing

    @Environment(\.dismiss) private var dismiss

    var body: some View {
        HStack(spacing: 10) {
            CircleButton(symbol: "chevron.left", label: "Back") { dismiss() }
            VStack(alignment: .leading, spacing: 1) {
                if let subtitle {
                    Text(subtitle.uppercased())
                        .font(.rounded(11, .bold))
                        .kerning(0.8)
                        .foregroundStyle(Theme.gold)
                }
                Text(title)
                    .font(.rounded(18, .bold))
                    .foregroundStyle(.white)
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
            }
            .shadow(color: .black.opacity(0.6), radius: 6)
            Spacer(minLength: 4)
            trailing()
            ModeSwitch(mode: $controller.mode)
                .fixedSize()
                .layoutPriority(2)
        }
        .padding(.horizontal, 16)
        .padding(.top, 6)
    }
}

extension StageTopBar where Trailing == EmptyView {
    init(title: String, subtitle: String? = nil, controller: StageController) {
        self.init(title: title, subtitle: subtitle, controller: controller) { EmptyView() }
    }
}

struct ModeSwitch: View {
    @Binding var mode: StageMode
    @Namespace private var namespace

    var body: some View {
        HStack(spacing: 0) {
            segment(.virtual, text: "3D", symbol: "rotate.3d")
            segment(.ar, text: "AR", symbol: "arkit")
        }
        .padding(3)
        .background {
            Capsule().fill(.ultraThinMaterial)
                .overlay(Capsule().fill(Theme.deep.opacity(0.4)))
                .overlay(Capsule().strokeBorder(.white.opacity(0.14), lineWidth: 1))
        }
        .environment(\.colorScheme, .dark)
    }

    private func segment(_ value: StageMode, text: String, symbol: String) -> some View {
        Button {
            withAnimation(.spring(duration: 0.3)) { mode = value }
        } label: {
            HStack(spacing: 4) {
                Image(systemName: symbol).font(.system(size: 13, weight: .semibold))
                Text(text).font(.rounded(14, .bold))
            }
            .fixedSize()
            .foregroundStyle(mode == value ? Color.black : Color.white.opacity(0.85))
            .padding(.horizontal, 11)
            .frame(height: 38)
            .background {
                if mode == value {
                    Capsule().fill(Theme.sunGradient).matchedGeometryEffect(id: "mode", in: namespace)
                }
            }
            .contentShape(Capsule())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(value == .ar ? "Augmented reality" : "3D view")
        .accessibilityAddTraits(mode == value ? .isSelected : [])
    }
}

/// Guidance shown while an AR session finds a surface and after the model is placed.
struct ARGuidance: View {
    @ObservedObject var controller: StageController
    var subject = "the solar system"
    @State private var showTips = true

    var body: some View {
        if controller.mode == .ar {
            switch controller.arPhase {
            case .unsupported:
                notice(symbol: "arkit", title: "AR needs a real iPhone or iPad",
                       message: "Augmented reality uses the camera and motion sensors, so it can't run here. You can still explore everything in 3D.",
                       button: "Explore in 3D") {
                    withAnimation { controller.mode = .virtual }
                }
            case .cameraDenied:
                notice(symbol: "camera.fill", title: "Camera access is off",
                       message: "To put \(subject) in your room, allow camera access for Science for Kids in Settings.",
                       button: "Open Settings") {
                    if let url = URL(string: UIApplication.openSettingsURLString) { UIApplication.shared.open(url) }
                }
            case .scanning:
                hint("Point at the floor or a table and move slowly", symbol: "iphone.radiowaves.left.and.right")
            case .ready:
                VStack(spacing: 12) {
                    hint("Tap to put \(subject) here", symbol: "hand.tap.fill")
                    Button("Place here") { controller.placeInAR() }
                        .buttonStyle(PillButtonStyle())
                }
            case .placed:
                HStack {
                    if showTips {
                        hint("Drag to turn  ·  Pinch to resize  ·  Walk around", symbol: "hand.draw.fill")
                            .transition(.opacity)
                            .task {
                                try? await Task.sleep(for: .seconds(6))
                                withAnimation { showTips = false }
                            }
                    }
                    Spacer(minLength: 0)
                    CircleButton(symbol: "arrow.up.and.down.and.arrow.left.and.right", label: "Move to a new spot") {
                        showTips = true
                        controller.repositionInAR()
                    }
                }
                .padding(.horizontal, 16)
            }
        }
    }

    private func hint(_ text: String, symbol: String) -> some View {
        Label(text, systemImage: symbol)
            .font(.rounded(14, .semibold))
            .foregroundStyle(.white)
            .padding(.horizontal, 14)
            .padding(.vertical, 10)
            .background(Capsule().fill(.black.opacity(0.55)))
            .overlay(Capsule().strokeBorder(.white.opacity(0.15), lineWidth: 1))
    }

    private func notice(symbol: String, title: String, message: String, button: String, action: @escaping () -> Void) -> some View {
        VStack(spacing: 12) {
            Image(systemName: symbol)
                .font(.system(size: 34, weight: .medium))
                .foregroundStyle(Theme.sunGradient)
            Text(title)
                .font(.rounded(20, .bold))
                .multilineTextAlignment(.center)
            Text(message)
                .font(.rounded(15))
                .foregroundStyle(Theme.secondaryText)
                .multilineTextAlignment(.center)
            Button(button, action: action)
                .buttonStyle(PillButtonStyle())
                .padding(.top, 4)
        }
        .foregroundStyle(.white)
        .glassPanel(padding: 24)
        .padding(.horizontal, 28)
    }
}

extension StageController {
    /// True when the scene itself is on screen (always in 3D, after placement in AR).
    var isContentVisible: Bool { mode == .virtual || arPhase == .placed }
}
