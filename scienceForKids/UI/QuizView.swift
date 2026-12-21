import SwiftUI

/// A round of multiple-choice questions on one topic's lessons.
struct QuizView: View {
    let topic: ScienceTopic
    @State private var questions: [QuizQuestion]
    @State private var index = 0
    @State private var picked: Int?
    @State private var score = 0
    @State private var missed: [Lesson] = []
    @State private var finished = false
    @AppStorage private var best: Int
    @ObservedObject private var narrator = Narrator.shared
    @Environment(\.dismiss) private var dismiss

    init(topic: ScienceTopic) {
        self.topic = topic
        _questions = State(initialValue: Quiz.makeRound(for: topic))
        _best = AppStorage(wrappedValue: 0, topic.bestScoreKey)
    }

    private var question: QuizQuestion { questions[index] }

    var body: some View {
        ZStack {
            SpaceBackground()
            VStack(spacing: 0) {
                topBar
                if finished {
                    results
                } else {
                    ScrollView {
                        VStack(alignment: .leading, spacing: 14) {
                            prompt
                            ForEach(question.options.indices, id: \.self) { option in
                                optionButton(option)
                            }
                            if let picked { feedback(correct: picked == question.correctIndex) }
                        }
                        .padding(.horizontal, 20)
                        .padding(.top, 18)
                        .padding(.bottom, 20)
                        .frame(maxWidth: 640)
                        .frame(maxWidth: .infinity)
                    }
                    .scrollIndicators(.hidden)
                    .id(index)
                    .transition(.asymmetric(insertion: .move(edge: .trailing).combined(with: .opacity), removal: .opacity))

                    if picked != nil {
                        Button(action: advance) {
                            Text(index == questions.count - 1 ? "See my score" : "Next question")
                                .frame(maxWidth: .infinity)
                        }
                        .buttonStyle(PillButtonStyle())
                        .padding(.horizontal, 20)
                        .padding(.bottom, 10)
                        .frame(maxWidth: 640)
                        .transition(.move(edge: .bottom).combined(with: .opacity))
                    }
                }
            }
        }
        .onAppear {
            applyLaunchState()
            readAloud()
        }
        .onDisappear { narrator.stop() }
    }

    // MARK: Pieces

    private var topBar: some View {
        HStack(spacing: 12) {
            CircleButton(symbol: "xmark", label: "Close quiz") { dismiss() }
            HStack(spacing: 4) {
                ForEach(questions.indices, id: \.self) { i in
                    Capsule()
                        .fill(i < index || finished ? AnyShapeStyle(Theme.gold)
                              : i == index ? AnyShapeStyle(.white.opacity(0.75)) : AnyShapeStyle(.white.opacity(0.2)))
                        .frame(height: 6)
                }
            }
            .accessibilityElement()
            .accessibilityLabel(finished ? "Quiz finished" : "Question \(index + 1) of \(questions.count)")
            NarrationButton(size: 36, read: readAloud)
            Label("\(score)", systemImage: "star.fill")
                .font(.rounded(15, .heavy))
                .monospacedDigit()
                .foregroundStyle(Theme.gold)
                .padding(.horizontal, 12)
                .frame(height: 36)
                .background(Capsule().fill(.white.opacity(0.1)))
                .accessibilityLabel("Score \(score)")
        }
        .padding(.horizontal, 16)
        .padding(.top, 6)
    }

    private var prompt: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(spacing: 8) {
                Text("QUESTION \(index + 1) OF \(questions.count)")
                    .font(.rounded(12, .bold))
                    .kerning(0.8)
                    .foregroundStyle(Theme.secondaryText)
                Spacer(minLength: 0)
                Label(question.lesson?.shortTitle ?? "The Planets", systemImage: question.lesson?.symbol ?? "globe")
                    .font(.rounded(11.5, .bold))
                    .foregroundStyle(question.lesson?.colors[0] ?? Theme.gold)
                    .lineLimit(1)
            }
            Text(question.prompt)
                .font(.rounded(25, .heavy))
                .foregroundStyle(.white)
                .fixedSize(horizontal: false, vertical: true)
        }
        .padding(.bottom, 4)
    }

    private func optionButton(_ option: Int) -> some View {
        let revealed = picked != nil
        let isCorrect = option == question.correctIndex
        let isPicked = option == picked
        let tint: Color = revealed && isCorrect ? Theme.mint : revealed && isPicked ? Theme.rose : .white
        // Light up each answer while it is being read out.
        let isBeingRead = !revealed && narrator.part == option + 1
        return Button {
            choose(option)
        } label: {
            HStack(spacing: 12) {
                Text(["A", "B", "C", "D"][option % 4])
                    .font(.rounded(15, .heavy))
                    .foregroundStyle(revealed && (isCorrect || isPicked) ? Color.black : Color.white)
                    .frame(width: 32, height: 32)
                    .background(Circle().fill(revealed && (isCorrect || isPicked) ? AnyShapeStyle(tint) : AnyShapeStyle(.white.opacity(0.14))))
                Text(question.options[option])
                    .font(.rounded(17, .semibold))
                    .foregroundStyle(.white)
                    .multilineTextAlignment(.leading)
                    .fixedSize(horizontal: false, vertical: true)
                Spacer(minLength: 0)
                if revealed && (isCorrect || isPicked) {
                    Image(systemName: isCorrect ? "checkmark.circle.fill" : "xmark.circle.fill")
                        .font(.system(size: 22, weight: .bold))
                        .foregroundStyle(tint)
                }
            }
            .padding(.horizontal, 14)
            .padding(.vertical, 12)
            .frame(maxWidth: .infinity, minHeight: 60, alignment: .leading)
            .background {
                RoundedRectangle(cornerRadius: 20, style: .continuous)
                    .fill(revealed && (isCorrect || isPicked) ? AnyShapeStyle(tint.opacity(0.18))
                          : isBeingRead ? AnyShapeStyle(Theme.gold.opacity(0.16)) : AnyShapeStyle(.white.opacity(0.08)))
                    .overlay(RoundedRectangle(cornerRadius: 20, style: .continuous)
                        .strokeBorder(revealed && (isCorrect || isPicked) ? tint.opacity(0.9) : isBeingRead ? Theme.gold.opacity(0.6) : .white.opacity(0.14),
                                      lineWidth: (revealed && (isCorrect || isPicked)) || isBeingRead ? 2 : 1))
            }
            .animation(.easeInOut(duration: 0.2), value: isBeingRead)
            .opacity(revealed && !isCorrect && !isPicked ? 0.5 : 1)
        }
        .buttonStyle(PressableStyle())
        .disabled(revealed)
        .accessibilityLabel(question.options[option])
        .accessibilityValue(revealed ? (isCorrect ? "Correct answer" : isPicked ? "Your answer, not correct" : "") : "")
    }

    private func feedback(correct: Bool) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Label(correct ? "That's right!" : "Not quite", systemImage: correct ? "hand.thumbsup.fill" : "lightbulb.fill")
                .font(.rounded(17, .heavy))
                .foregroundStyle(correct ? Theme.mint : Theme.gold)
            Text(question.explanation)
                .font(.rounded(15, .medium))
                .foregroundStyle(.white.opacity(0.88))
                .fixedSize(horizontal: false, vertical: true)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .glassPanel(cornerRadius: 20, padding: 14)
        .transition(.move(edge: .bottom).combined(with: .opacity))
    }

    private var stars: Int {
        let fraction = Double(score) / Double(max(questions.count, 1))
        return fraction >= 0.85 ? 3 : fraction >= 0.6 ? 2 : fraction >= 0.35 ? 1 : 0
    }

    private var resultMessage: String {
        stars == 3 ? "Out of this world! You really know your science."
            : stars == 2 ? "Great work, space explorer!"
            : "Good try! Every explorer gets better with practice."
    }

    /// Read what is on screen: the question and its answers, then the explanation, then the result.
    private func readAloud() {
        if finished {
            narrator.say(resultMessage)
        } else if let picked {
            narrator.say([picked == question.correctIndex ? "That's right!" : "Not quite", question.explanation])
        } else {
            narrator.say([question.prompt] + question.options)
        }
    }

    private var results: some View {
        ScrollView {
            VStack(spacing: 18) {
                HStack(spacing: 10) {
                    ForEach(0..<3, id: \.self) { i in
                        Image(systemName: i < stars ? "star.fill" : "star")
                            .font(.system(size: i == 1 ? 62 : 46, weight: .bold))
                            .foregroundStyle(i < stars ? AnyShapeStyle(Theme.sunGradient) : AnyShapeStyle(.white.opacity(0.25)))
                            .shadow(color: i < stars ? Theme.gold.opacity(0.6) : .clear, radius: 14)
                            .offset(y: i == 1 ? -10 : 0)
                    }
                }
                .padding(.top, 36)
                .accessibilityElement()
                .accessibilityLabel("\(stars) of 3 stars")

                Text("\(score) out of \(questions.count)")
                    .font(.rounded(40, .heavy))
                    .foregroundStyle(.white)
                Text(resultMessage)
                    .font(.rounded(17, .medium))
                    .foregroundStyle(Theme.secondaryText)
                    .multilineTextAlignment(.center)
                    .fixedSize(horizontal: false, vertical: true)

                Label("Best score: \(best) out of \(Quiz.roundLength)", systemImage: "trophy.fill")
                    .font(.rounded(14, .bold))
                    .foregroundStyle(Theme.gold)
                    .padding(.horizontal, 14)
                    .frame(height: 36)
                    .background(Capsule().fill(.white.opacity(0.1)))

                if !missed.isEmpty {
                    VStack(alignment: .leading, spacing: 8) {
                        Text("Worth another look")
                            .font(.rounded(16, .bold))
                            .foregroundStyle(.white)
                        ForEach(topic.lessons.filter(missed.contains)) { lesson in
                            Label("Lesson \(lesson.number) · \(lesson.title)", systemImage: lesson.symbol)
                                .font(.rounded(14.5, .semibold))
                                .foregroundStyle(lesson.colors[0])
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .glassPanel(cornerRadius: 22, padding: 16)
                }

                VStack(spacing: 10) {
                    Button(action: restart) {
                        Label("Play again", systemImage: "arrow.clockwise").frame(maxWidth: .infinity)
                    }
                    .buttonStyle(PillButtonStyle())
                    Button { dismiss() } label: {
                        Text("Back to lessons").frame(maxWidth: .infinity)
                    }
                    .buttonStyle(PillButtonStyle(filled: false))
                }
                .padding(.top, 6)
            }
            .padding(.horizontal, 24)
            .padding(.bottom, 24)
            .frame(maxWidth: 520)
            .frame(maxWidth: .infinity)
        }
        .scrollIndicators(.hidden)
        .transition(.opacity.combined(with: .scale(scale: 0.94)))
    }

    // MARK: Actions

    private func choose(_ option: Int) {
        guard picked == nil else { return }
        let correct = option == question.correctIndex
        if correct {
            score += 1
        } else if let lesson = question.lesson, !missed.contains(lesson) {
            missed.append(lesson)
        }
        UINotificationFeedbackGenerator().notificationOccurred(correct ? .success : .warning)
        withAnimation(.spring(duration: 0.35)) { picked = option }
        readAloud()
    }

    private func advance() {
        withAnimation(.easeInOut(duration: 0.3)) {
            if index < questions.count - 1 {
                index += 1
                picked = nil
            } else {
                best = max(best, score)
                finished = true
            }
        }
        readAloud()
    }

    private func restart() {
        withAnimation(.easeInOut(duration: 0.3)) {
            questions = Quiz.makeRound(for: topic)
            index = 0
            picked = nil
            score = 0
            missed = []
            finished = false
        }
        readAloud()
    }

    /// Screenshot hook: `-startRoute quiz -startStep 1` answers the first question correctly,
    /// `2` answers it wrongly and `3` jumps to a finished round.
    private func applyLaunchState() {
        guard UserDefaults.standard.string(forKey: "startRoute")?.hasSuffix("quiz") == true else { return }
        switch UserDefaults.standard.integer(forKey: "startStep") {
        case 1: choose(question.correctIndex)
        case 2: choose((question.correctIndex + 1) % question.options.count)
        case 3:
            score = 6
            missed = Array(topic.lessons.suffix(2))
            index = questions.count - 1
            finished = true
        default: break
        }
    }
}

#Preview {
    QuizView(topic: .universe).preferredColorScheme(.dark)
}
