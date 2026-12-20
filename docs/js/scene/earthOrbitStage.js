// Sun in the middle, a tilted Earth travelling around it through the year.
// Used by the "trip around the Sun" and "seasons" lessons. A port of EarthOrbitStage.swift.
import * as THREE from 'three';
import { Stage, BodyNode } from './stage.js';
import * as assets from './assets.js';
import { v3, quatFromTo } from './util.js';
import { EARTH } from '../data/bodies.js';
import * as Astronomy from '../data/astronomy.js';

const X_AXIS = v3(1, 0, 0);

export class EarthOrbitStage extends Stage {
  constructor({ earthRadius = 0.05 } = {}) {
    super();
    this.orbitRadius = 0.46;
    this.isPlaying = true;
    this.daysPerSecond = 18;
    this.spinsPerSecond = 0.22;
    this._day = 80;

    this.defaultPose = { yaw: 0.35, pitch: 0.62, distance: 2.35 };
    this.distanceRange = [0.15, 4];

    this.earth = new BodyNode(EARTH, { radius: earthRadius });
    this.addSun(0.085);
    this.addOrbitLine(this.orbitRadius, { brightness: 0.5 });
    this.addBody(this.earth);

    this._axisParts = [this.earth.addAxisLine(0xffffff)];
    this._axisParts.push(this.addLabel('N', { size: 0.026, at: v3(0, earthRadius * 1.85, 0), to: this.earth.tilt }));

    // Month names around the orbit.
    const tickGeometry = new THREE.SphereGeometry(0.0038, 12, 8);
    const tickMaterial = assets.glow(1, 0.8);
    for (let month = 0; month < 12; month++) {
      const mid = Astronomy.firstDayOfMonth(month) + 14;
      this.addLabel(Astronomy.monthShort[month], {
        size: 0.024, color: 0.85,
        at: Stage.orbitPosition(this.orbitRadius + 0.075, EarthOrbitStage.angleForDay(mid)),
      });
      const tick = new THREE.Mesh(tickGeometry, tickMaterial);
      tick.position.copy(Stage.orbitPosition(this.orbitRadius, EarthOrbitStage.angleForDay(Astronomy.firstDayOfMonth(month))));
      this.root.add(tick);
    }

    // Closest / farthest points.
    this._distanceMarkers = [[3, 'Closest to Sun\n147 million km'], [185, 'Farthest from Sun\n152 million km']].map(([day, text]) =>
      this.addLabel(text, {
        size: 0.021, color: [1, 0.72, 0.35],
        at: Stage.orbitPosition(this.orbitRadius - 0.11, EarthOrbitStage.angleForDay(day)).add(v3(0, 0.06, 0)),
      }));

    // Solstices and equinoxes (named for the northern half of Earth), inside the orbit so they clear the month names.
    this._seasonMarkers = [[80, 'March equinox'], [172, 'June solstice'], [266, 'September equinox'], [355, 'December solstice']].map(([day, text]) =>
      this.addLabel(text, {
        size: 0.021, color: [0.55, 0.85, 1],
        at: Stage.orbitPosition(this.orbitRadius - 0.17, EarthOrbitStage.angleForDay(day)),
      }));

    this._sunRay = new THREE.Mesh(new THREE.BoxGeometry(1, 0.0022, 0.0022), assets.glow([1, 0.85, 0.4], 0.55));
    this.root.add(this._sunRay);

    this._cityPin = new THREE.Mesh(new THREE.SphereGeometry(earthRadius * 0.085, 16, 10), assets.glow([1, 0.3, 0.45]));
    this.earth.spinFrame.add(this._cityPin);
    this._latitudeRing = null;

    this._showAxis = true;
    this.showDistanceMarkers = false;
    this.showSeasonMarkers = false;
    this.showSunRay = false;
    this.showCity = false;
    this._placeEarth();
  }

  /** Orbit angle for a day: the north pole leans towards +X, so Earth sits at −X on the June solstice. */
  static angleForDay(day) {
    return Math.PI + 2 * Math.PI * (day - Astronomy.juneSolsticeDay) / Astronomy.daysPerYear;
  }

  /** 1...366.25 */
  get dayOfYear() { return this._day; }
  set dayOfYear(value) {
    this._day = value;
    this._placeEarth();
  }

  get showAxis() { return this._showAxis; }
  set showAxis(value) {
    this._showAxis = value;
    this._axisParts.forEach(part => { part.visible = value; });
  }

  get showDistanceMarkers() { return this._showDistance; }
  set showDistanceMarkers(value) {
    this._showDistance = value;
    this._distanceMarkers.forEach(marker => { marker.visible = value; });
  }

  get showSeasonMarkers() { return this._showSeasons; }
  set showSeasonMarkers(value) {
    this._showSeasons = value;
    this._seasonMarkers.forEach(marker => { marker.visible = value; });
  }

  get showSunRay() { return this._sunRay.visible; }
  set showSunRay(value) { this._sunRay.visible = value; }

  get showCity() { return this._showCity; }
  set showCity(value) {
    this._showCity = value;
    this._cityPin.visible = value;
    if (this._latitudeRing) this._latitudeRing.visible = value;
  }

  /** Mark a city (from Astronomy.CITIES) with a pin and the circle its latitude traces each day. */
  setCity(city) {
    const r = this.earth.radius;
    if (this._latitudeRing) {
      this._latitudeRing.removeFromParent();
      this._latitudeRing.geometry.dispose();
    }
    const phi = city.latitude * Math.PI / 180;
    const ring = new THREE.Mesh(
      assets.tube(Math.cos(phi) * r * 1.012, r * 0.018, { segments: 96 }),
      this._ringMaterial || (this._ringMaterial = assets.glow([1, 0.4, 0.55], 0.9)));
    ring.position.set(0, Math.sin(phi) * r * 1.012, 0);
    ring.visible = this._showCity;
    this.earth.tilt.add(ring);
    this._latitudeRing = ring;
    this._cityPin.position.copy(BodyNode.surfacePoint(city.latitude, city.longitude).multiplyScalar(r * 1.02));
  }

  update(dt) {
    if (!this.isPlaying) return;
    let day = this._day + dt * this.daysPerSecond;
    if (day > 366.25) day -= Astronomy.daysPerYear;
    this.dayOfYear = day;
    this.earth.spinAngle += dt * this.spinsPerSecond * 2 * Math.PI;
    this.earth.cloudAngle += dt * 0.04;
  }

  _placeEarth() {
    const position = Stage.orbitPosition(this.orbitRadius, EarthOrbitStage.angleForDay(this._day));
    this.earth.root.position.copy(position);

    // Beam of sunlight from the Sun's surface to Earth's.
    const sunRadius = this.sun ? this.sun.radius : 0;
    const length = Math.max(position.length() - sunRadius - this.earth.radius * 1.15, 0.01);
    const direction = position.clone().normalize();
    this._sunRay.scale.set(length, 1, 1);
    this._sunRay.position.copy(direction).multiplyScalar(sunRadius + length / 2);
    this._sunRay.quaternion.copy(quatFromTo(X_AXIS, direction));
  }
}
