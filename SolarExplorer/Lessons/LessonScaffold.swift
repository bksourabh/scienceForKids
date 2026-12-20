import SwiftUI

/// Common layout for every lesson: the stage fills the screen, with an
/// interactive widget and the step-by-step story in a panel at the bottom.
struct LessonScaffold<Widget: View>: View {
    let lesson: Lesson
    @ObservedObject var controller: StageController
    @Binding var step: Int
    var arSubject = "the model"
    @ViewBuilder var widget: () -> Widget

    @State private var storyHidden = false
    @Environment(\.dismiss) private var dismiss

    private var steps: [LessonStep] { lesson.steps }

    var body: some View {
        ZStack {
            Color.black.ignoresSafeArea()
            StageView(controller: controller)
                .id(controller.mode)
                .ignoresSafeArea()

            VStack(spacing: 10) {
                StageTopBar(title: lesson.shortTitle, subtitle: "Lesson \(lesson.number)", controller: controller)
                if controller.mode == .ar && controller.arPhase == .placed {
                    ARGuidance(controller: controller, subject: arSubject)
                }
                Spacer(minLength: 0)
                if controller.mode == .ar && controller.arPhase != .placed {
                    ARGuidance(controller: controller, subject: arSubject)
                    Spacer(minLength: 0)
                }
                if controller.isContentVisible {
                    panel
                        .padding(.horizontal, 10)
                        .padding(.bottom, 4)
                        .transition(.move(edge: .bottom).combined(with: .opacity))
                }
            }
            .animation(.easeInOut(duration: 0.3), value: controller.arPhase)
        }
        .statusBarHidden()
        .onChange(of: step, initial: true) { readAloud() }
        .onDisappear { Narrator.shared.stop() }
    }

    private func readAloud() {
        Narrator.shared.say("\(steps[step].title)\n\(steps[step].text)")
    }

    private var panel: some View {
        VStack(alignment: .leading, spacing: 12) {
            widget()
            Rectangle().fill(.white.opacity(0.12)).frame(height: 1)
            story
        }
        .foregroundStyle(.white)
        .glassPanel(cornerRadius: 28, padding: 14)
        .frame(maxWidth: 560)
    }

    private var story: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(spacing: 8) {
            Button {
                withAnimation(.spring(duration: 0.35)) { storyHidden.toggle() }
            } label: {
                HStack(spacing: 8) {
                    Text("\(step + 1)")
                        .font(.rounded(13, .heavy))
                        .foregroundStyle(.black)
                        .frame(width: 24, height: 24)
                        .background(Circle().fill(LinearGradient(colors: lesson.colors, startPoint: .top, endPoint: .bottom)))
                    Text(steps[step].title)
                        .font(.rounded(18, .bold))
                        .multilineTextAlignment(.leading)
                    Spacer(minLength: 4)
                    Image(systemName: "chevron.down")
                        .font(.system(size: 13, weight: .bold))
                        .foregroundStyle(.white.opacity(0.5))
                        .rotationEffect(.degrees(storyHidden ? 180 : 0))
                }
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityHint(storyHidden ? "Show the explanation" : "Hide the explanation")
            NarrationButton(read: readAloud)
            }

            if !storyHidden {
                Text(steps[step].text)
                    .font(.rounded(15))
                    .foregroundStyle(.white.opacity(0.88))
                    .lineSpacing(2)
                    .fixedSize(horizontal: false, vertical: true)
                    .frame(maxWidth: .infinity, minHeight: 78, alignment: .topLeading)
                    .id(step)
                    .transition(.opacity)
            }

            HStack(spacing: 10) {
                Button {
                    withAnimation(.easeInOut(duration: 0.25)) { step -= 1 }
                } label: {
                    Image(systemName: "arrow.left")
                }
                .buttonStyle(PillButtonStyle(filled: false))
                .disabled(step == 0)
                .opacity(step == 0 ? 0.35 : 1)
                .accessibilityLabel("Previous step")

                HStack(spacing: 6) {
                    ForEach(steps.indices, id: \.self) { index in
                        Capsule()
                            .fill(index == step ? AnyShapeStyle(lesson.colors[0]) : AnyShapeStyle(.white.opacity(0.22)))
                            .frame(width: index == step ? 20 : 7, height: 7)
                    }
                }
                .frame(maxWidth: .infinity)
                .accessibilityElement()
                .accessibilityLabel("Step \(step + 1) of \(steps.count)")

                Button {
                    if step < steps.count - 1 {
                        withAnimation(.easeInOut(duration: 0.25)) { step += 1 }
                    } else {
                        dismiss()
                    }
                } label: {
                    if step < steps.count - 1 {
                        Label("Next", systemImage: "arrow.right").labelStyle(TrailingIconStyle())
                    } else {
                        Label("Done", systemImage: "checkmark").labelStyle(TrailingIconStyle())
                    }
                }
                .buttonStyle(PillButtonStyle())
            }
        }
    }
}

private struct TrailingIconStyle: LabelStyle {
    func makeBody(configuration: Configuration) -> some View {
        HStack(spacing: 6) {
            configuration.title
            configuration.icon
        }
    }
}

/// Small labelled value used in lesson widgets.
struct StatTile: View {
    let label: String
    let value: String
    var symbol: String?
    var tint: Color = Theme.gold

    var body: some View {
        VStack(alignment: .leading, spacing: 1) {
            HStack(spacing: 4) {
                if let symbol {
                    Image(systemName: symbol).font(.system(size: 10, weight: .bold)).foregroundStyle(tint)
                }
                Text(label.uppercased())
                    .font(.rounded(10, .bold))
                    .kerning(0.5)
                    .foregroundStyle(Theme.secondaryText)
                    .lineLimit(1)
            }
            Text(value)
                .font(.rounded(16, .bold))
                .monospacedDigit()
                .lineLimit(1)
                .minimumScaleFactor(0.7)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.horizontal, 10)
        .padding(.vertical, 7)
        .background(RoundedRectangle(cornerRadius: 12, style: .continuous).fill(.white.opacity(0.07)))
    }
}

/// Compact play / pause control used beside sliders.
struct PlayButton: View {
    @Binding var isPlaying: Bool

    var body: some View {
        CircleButton(symbol: isPlaying ? "pause.fill" : "play.fill", label: isPlaying ? "Pause" : "Play", prominent: true) {
            isPlaying.toggle()
        }
    }
}
