import Charts
import SwiftUI

/// Topic 3 — how sunrise and sunset times change with the seasons.
struct SeasonsLessonView: View {
    @StateObject private var controller = StageController(stage: EarthOrbitStage(earthRadius: 0.07))
    @State private var step = UserDefaults.standard.integer(forKey: "startStep")
    @State private var isPlaying = true
    @State private var city = City.all[3]

    private var stage: EarthOrbitStage { controller.stage as! EarthOrbitStage }

    var body: some View {
        LessonScaffold(lesson: .seasons, controller: controller, step: $step, arSubject: "the Sun and Earth") {
            VStack(spacing: 10) {
                cityPicker
                TimelineView(.animation(minimumInterval: 1.0 / 20.0)) { _ in
                    readout(day: stage.dayOfYear)
                }
            }
        }
        .onChange(of: step, initial: true) { _, value in configure(step: value) }
        .onChange(of: isPlaying) { _, value in stage.isPlaying = value }
        .onChange(of: city, initial: true) { _, value in stage.setCity(value) }
        .onAppear {
            controller.verticalBias = 0.2
            stage.showCity = true
            stage.showSunRay = true
            stage.showSeasonMarkers = true
        }
    }

    private var cityPicker: some View {
        ScrollView(.horizontal) {
            HStack(spacing: 6) {
                ForEach(City.all) { item in
                    let isSelected = item == city
                    Button {
                        city = item
                    } label: {
                        VStack(spacing: 0) {
                            Text(item.name).font(.rounded(13.5, .bold))
                            Text(item.latitudeLabel).font(.rounded(10.5, .semibold)).opacity(0.7)
                        }
                        .foregroundStyle(isSelected ? Color.black : Color.white)
                        .padding(.horizontal, 12)
                        .frame(height: 44)
                        .background(
                            Capsule().fill(isSelected ? AnyShapeStyle(Theme.rose) : AnyShapeStyle(.white.opacity(0.09)))
                        )
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel("\(item.name), latitude \(item.latitudeLabel)")
                    .accessibilityAddTraits(isSelected ? .isSelected : [])
                }
            }
        }
        .scrollIndicators(.hidden)
        .padding(.horizontal, -4)
    }

    private func readout(day: Double) -> some View {
        let times = Astronomy.sunTimes(latitude: city.latitude, dayOfYear: day)
        let sunrise: String, sunset: String
        switch times.kind {
        case .normal:
            sunrise = Astronomy.clockString(hours: times.sunrise)
            sunset = Astronomy.clockString(hours: times.sunset)
        case .midnightSun:
            sunrise = "Never sets"
            sunset = "Never sets"
        case .polarNight:
            sunrise = "Stays down"
            sunset = "Stays down"
        }
        return VStack(spacing: 8) {
            HStack(spacing: 6) {
                StatTile(label: "Sunrise", value: sunrise, symbol: "sunrise.fill")
                StatTile(label: "Sunset", value: sunset, symbol: "sunset.fill", tint: Theme.ember)
                StatTile(label: "Daylight", value: Astronomy.durationString(hours: times.daylight), symbol: "sun.max.fill")
            }
            HStack(alignment: .center, spacing: 10) {
                PlayButton(isPlaying: $isPlaying)
                VStack(alignment: .leading, spacing: 2) {
                    HStack {
                        Text(Astronomy.dateString(dayOfYear: day))
                            .font(.rounded(13, .bold))
                        Text("· \(Astronomy.seasonName(dayOfYear: day, northern: city.latitude >= 0)) in \(city.name)")
                            .font(.rounded(12, .semibold))
                            .foregroundStyle(Theme.secondaryText)
                            .lineLimit(1)
                    }
                    DaylightChart(latitude: city.latitude, day: day) { newDay in
                        isPlaying = false
                        stage.dayOfYear = newDay
                    }
                    .frame(height: 84)
                }
            }
        }
    }

    private func configure(step: Int) {
        func jump(to day: Double, yaw: Float) {
            isPlaying = false
            stage.isPlaying = false
            stage.dayOfYear = day
            controller.follow(stage.earth.root, distance: 0.8)
            controller.setPose(yaw: yaw, pitch: 0.12)
        }
        switch step {
        case 1: jump(to: 172, yaw: 0)
        case 2: jump(to: 355, yaw: 0)
        case 3: jump(to: 80, yaw: .pi / 2)
        default:
            isPlaying = true
            stage.isPlaying = true
            stage.daysPerSecond = step == 0 ? 14 : 10
            controller.follow(nil, distance: stage.defaultPose.distance)
            controller.setPose(yaw: stage.defaultPose.yaw, pitch: step == 0 ? stage.defaultPose.pitch : 0.75)
        }
    }
}

/// Daylight through the year: the bright band is the time between sunrise and sunset.
/// Drag across it to change the date.
struct DaylightChart: View {
    let latitude: Double
    let day: Double
    let onScrub: (Double) -> Void

    private struct Sample: Identifiable {
        let day: Double
        let sunrise: Double
        let sunset: Double
        var id: Double { day }
    }

    private var samples: [Sample] {
        stride(from: 1.0, through: 365.0, by: 4).map { d in
            let t = Astronomy.sunTimes(latitude: latitude, dayOfYear: d)
            return Sample(day: d, sunrise: t.sunrise, sunset: t.sunset)
        }
    }

    var body: some View {
        Chart {
            ForEach(samples) { sample in
                AreaMark(x: .value("Day", sample.day),
                         yStart: .value("Sunrise", sample.sunrise),
                         yEnd: .value("Sunset", sample.sunset))
                    .foregroundStyle(LinearGradient(colors: [Theme.ember.opacity(0.85), Theme.gold, Theme.ember.opacity(0.85)],
                                                    startPoint: .bottom, endPoint: .top))
                    .interpolationMethod(.monotone)
            }
            RuleMark(x: .value("Today", min(day, 365)))
                .foregroundStyle(.white)
                .lineStyle(StrokeStyle(lineWidth: 2))
        }
        .chartXScale(domain: 1...365)
        .chartYScale(domain: 0...24)
        .chartXAxis {
            AxisMarks(values: (0..<12).map { Astronomy.firstDay(ofMonth: $0) + 14 }) { value in
                AxisValueLabel {
                    if let d = value.as(Double.self) {
                        Text(String(Astronomy.monthShort[Astronomy.monthAndDay(dayOfYear: d).month].prefix(1)))
                            .font(.rounded(9.5, .bold))
                            .foregroundStyle(Theme.secondaryText)
                    }
                }
            }
        }
        .chartYAxis {
            AxisMarks(position: .leading, values: [0, 6, 12, 18, 24]) { value in
                AxisGridLine().foregroundStyle(.white.opacity(0.12))
                AxisValueLabel {
                    if let h = value.as(Int.self) {
                        Text(["12a", "6a", "12p", "6p", "12a"][h / 6])
                            .font(.rounded(9, .semibold))
                            .foregroundStyle(Theme.secondaryText)
                    }
                }
            }
        }
        .chartPlotStyle { plot in
            plot.background(Color(red: 0.04, green: 0.06, blue: 0.2).opacity(0.9))
                .clipShape(RoundedRectangle(cornerRadius: 6, style: .continuous))
        }
        .chartOverlay { proxy in
            GeometryReader { geometry in
                Rectangle().fill(.clear).contentShape(Rectangle())
                    .gesture(DragGesture(minimumDistance: 0).onChanged { value in
                        guard let frame = proxy.plotFrame else { return }
                        let x = value.location.x - geometry[frame].origin.x
                        if let d: Double = proxy.value(atX: x) {
                            onScrub(min(max(d, 1), 365))
                        }
                    })
            }
        }
        .accessibilityLabel("Daylight through the year")
        .accessibilityValue("Drag to change the date")
    }
}
