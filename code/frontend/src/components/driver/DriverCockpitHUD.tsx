import React from 'react';
import { UberMap } from '../map/UberMap';
import type { Ride } from '../../types';

interface DriverCockpitHUDProps {
  ride: Ride;
  driverCoords: [number, number]; // [lng, lat]
  driverBearing: number;          // 0-360 degrees
  routeCoordinates: [number, number][];
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  speedKmh?: number;
}

export const DriverCockpitHUD: React.FC<DriverCockpitHUDProps> = ({
  ride,
  driverCoords,
  driverBearing,
  routeCoordinates,
  theme,
  onToggleTheme,
  speedKmh = 42,
}) => {
  const isHeadingToPickup = ride.status === 'ACCEPTED' || ride.status === 'MATCHED';
  const targetLabel = isHeadingToPickup ? 'Pickup: ' + ride.pickupAddress : 'Dropoff: ' + ride.dropoffAddress;

  // Cardinal direction from bearing
  const getCardinalDirection = (deg: number) => {
    const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    const idx = Math.round(deg / 45) % 8;
    return directions[idx];
  };

  return (
    <div className={`driver-cockpit-hud-container theme-${theme}`}>
      {/* 3D Perspective Map with Vector Buildings & Camera Following Driver Bearing */}
      <div className="cockpit-map-canvas-wrapper" style={{ height: '360px', position: 'relative' }}>
        <UberMap
          center={driverCoords}
          zoom={16}
          pitch={50}
          bearing={driverBearing}
          pickupCoords={[ride.pickupLng, ride.pickupLat]}
          dropoffCoords={[ride.dropoffLng, ride.dropoffLat]}
          driverCoords={driverCoords}
          driverBearing={driverBearing}
          routeCoordinates={routeCoordinates}
          theme={theme}
          enable3dBuildings={true}
          interactivePins={false}
        />

        {/* Turn-by-Turn Guidance Banner */}
        <div className="cockpit-turn-banner">
          <div className="turn-banner-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M12 19V5M5 12l7-7 7 7" />
            </svg>
          </div>
          <div className="turn-banner-info">
            <div className="turn-distance tabular-nums">In 400 m</div>
            <div className="turn-street">{targetLabel}</div>
          </div>
          <button
            type="button"
            className="theme-toggle-btn"
            onClick={onToggleTheme}
            title={theme === 'dark' ? 'Switch to Day Mode' : 'Switch to Night Mode'}
          >
            {theme === 'dark' ? '☀️ Day' : '🌙 Night'}
          </button>
        </div>

        {/* Bottom Cockpit Telemetry HUD */}
        <div className="cockpit-telemetry-hud">
          <div className="cockpit-stat-item">
            <span className="stat-label">SPEED</span>
            <span className="stat-value tabular-nums">{speedKmh} <small>km/h</small></span>
          </div>
          <div className="cockpit-stat-divider"></div>
          <div className="cockpit-stat-item">
            <span className="stat-label">HEADING</span>
            <span className="stat-value tabular-nums">
              {Math.round(driverBearing).toString().padStart(3, '0')}° {getCardinalDirection(driverBearing)}
            </span>
          </div>
          <div className="cockpit-stat-divider"></div>
          <div className="cockpit-stat-item">
            <span className="stat-label">3D BUILDINGS</span>
            <span className="stat-value text-accent" style={{ fontSize: '11px' }}>Active</span>
          </div>
        </div>
      </div>
    </div>
  );
};
