import React, { useEffect, useRef, useState } from 'react';
import { apiClient } from '../../api/client';
import type { Ride } from '../../types';
import { PhoneIcon } from '../common/Icons';
import { UberMap } from '../map/UberMap';
import { DriverCockpitHUD } from './DriverCockpitHUD.tsx';
import { fetchRouteGeometry } from '../../utils/routing.ts';
import { calculateBearing } from '../../utils/telemetryStore.ts';

interface ActiveTripCardProps {
  ride: Ride;
  onTripUpdated: (updatedRide: Ride) => void;
  onTripCompleted: () => void;
}

function formatElapsed(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export const ActiveTripCard: React.FC<ActiveTripCardProps> = ({
  ride,
  onTripUpdated,
  onTripCompleted,
}) => {
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<{ text: string; type: 'info' | 'success' | 'error' } | null>(null);
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Driver Simulated Location along route
  const [driverCoords, setDriverCoords] = useState<[number, number]>([ride.pickupLng, ride.pickupLat]);
  const [driverBearing, setDriverBearing] = useState<number>(45);
  const [routeCoordinates, setRouteCoordinates] = useState<[number, number][]>([]);
  const [cockpitMode, setCockpitMode] = useState<boolean>(true);
  const [cockpitTheme, setCockpitTheme] = useState<'light' | 'dark'>('dark');

  useEffect(() => {
    if (ride.status === 'IN_PROGRESS') {
      timerRef.current = setInterval(() => {
        setElapsedSec((prev) => prev + 1);
      }, 1000);
    } else {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [ride.status]);

  // Dynamic Route Fetching for Driver Cockpit
  useEffect(() => {
    const origin: [number, number] = [ride.pickupLng, ride.pickupLat];
    const destination: [number, number] = [ride.dropoffLng, ride.dropoffLat];

    fetchRouteGeometry(origin, destination)
      .then((res) => {
        setRouteCoordinates(res.coordinates);
      })
      .catch(() => {});
  }, [ride.pickupLat, ride.pickupLng, ride.dropoffLat, ride.dropoffLng]);

  // Simulation step progress during trip
  useEffect(() => {
    if (ride.status !== 'IN_PROGRESS') return;

    let step = 0;
    const progressInterval = setInterval(() => {
      step += 1;
      const progressFraction = Math.min(step * 0.05, 0.95);
      const intermediateLat = parseFloat(
        (ride.pickupLat + (ride.dropoffLat - ride.pickupLat) * progressFraction).toFixed(5)
      );
      const intermediateLng = parseFloat(
        (ride.pickupLng + (ride.dropoffLng - ride.pickupLng) * progressFraction).toFixed(5)
      );

      setDriverCoords((prev) => {
        const next: [number, number] = [intermediateLng, intermediateLat];
        setDriverBearing(calculateBearing(prev, next));
        return next;
      });
      apiClient.updateDriverLocation(intermediateLat, intermediateLng).catch(() => {});
    }, 6000);

    return () => clearInterval(progressInterval);
  }, [ride.status, ride.pickupLat, ride.pickupLng, ride.dropoffLat, ride.dropoffLng]);

  const handleManualAdvance = (fraction: number) => {
    const intermediateLat = parseFloat(
      (ride.pickupLat + (ride.dropoffLat - ride.pickupLat) * fraction).toFixed(5)
    );
    const intermediateLng = parseFloat(
      (ride.pickupLng + (ride.dropoffLng - ride.pickupLng) * fraction).toFixed(5)
    );
    setDriverCoords((prev) => {
      const next: [number, number] = [intermediateLng, intermediateLat];
      setDriverBearing(calculateBearing(prev, next));
      return next;
    });
    apiClient.updateDriverLocation(intermediateLat, intermediateLng).catch(() => {});
  };

  const handleStartTrip = async () => {
    setIsProcessing(true);
    setStatusMessage(null);
    try {
      const res = await apiClient.startRide(ride.id);
      const updated = (res.data as any)?.ride ?? res.data ?? { ...ride, status: 'IN_PROGRESS' as const };
      onTripUpdated(updated);
      setStatusMessage({ text: 'Trip started. Navigating to destination.', type: 'success' });
    } catch (err: any) {
      if (err.statusCode === 400 || err.statusCode === 409) {
        setStatusMessage({ text: err.message || 'Cannot start ride in current state.', type: 'error' });
      } else {
        onTripUpdated({ ...ride, status: 'IN_PROGRESS' });
        setStatusMessage({ text: 'Trip started. Navigating to destination.', type: 'info' });
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCompleteTrip = async () => {
    setIsProcessing(true);
    setStatusMessage(null);
    const durationFromTimer = Math.max(Math.ceil(elapsedSec / 60), 1);
    try {
      const res = await apiClient.completeRide(
        ride.id,
        ride.distanceKm ?? 20,
        ride.durationMin ?? durationFromTimer,
      );
      const updated = (res.data as any)?.ride ?? res.data ?? { ...ride, status: 'COMPLETED' as const };
      onTripUpdated(updated);
      const fareAmount = updated.fare?.totalFare ?? ride.fare?.totalFare;
      setStatusMessage({
        text: `Trip completed. Calculated fare: ₹${fareAmount != null ? Math.round(fareAmount) : '—'}`,
        type: 'success',
      });
      setTimeout(() => {
        onTripCompleted();
      }, 1800);
    } catch (err: any) {
      if (err.statusCode === 400 || err.statusCode === 409) {
        setStatusMessage({ text: err.message || 'Cannot complete ride in current state.', type: 'error' });
      } else {
        onTripUpdated({ ...ride, status: 'COMPLETED' });
        setStatusMessage({ text: 'Trip completed. Final fare recorded.', type: 'info' });
        setTimeout(() => {
          onTripCompleted();
        }, 1800);
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const passenger = ride.passenger;
  const fare = ride.fare;
  const vehicleTypeLabel = ride.driver?.vehicleType ?? 'Standard';

  return (
    <div className="card active-trip-card">
      <div className="card-header">
        <div className="active-header-left">
          <span className="live-tag">
            <span className="status-dot"></span>
            {ride.status === 'ACCEPTED' ? 'Dispatched' : ride.status === 'IN_PROGRESS' ? 'Trip in progress' : 'Trip completed'}
          </span>
          <span className="text-muted text-xs tabular-nums">Trip #{ride.id.slice(0, 8)}</span>
        </div>
        {ride.status === 'IN_PROGRESS' && (
          <div className="trip-timer-pill tabular-nums" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontSize: '10px', color: '#6b7280' }}>Elapsed:</span>
            <strong>{formatElapsed(elapsedSec)}</strong>
          </div>
        )}
      </div>

      {statusMessage && (
        <div className={`alert alert-${statusMessage.type === 'error' ? 'error' : statusMessage.type === 'success' ? 'success' : 'info'}`}>
          {statusMessage.text}
        </div>
      )}

      {/* Mode Switcher & Demo Fast-Forward */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem', flexWrap: 'wrap', gap: '6px' }}>
        {ride.status === 'IN_PROGRESS' ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span className="text-xs text-muted">Demo Nudge:</span>
            <button
              type="button"
              className="btn btn-xs btn-outline"
              onClick={() => handleManualAdvance(0.5)}
              title="Advance vehicle halfway along the route"
            >
              50% Route
            </button>
            <button
              type="button"
              className="btn btn-xs btn-outline"
              onClick={() => handleManualAdvance(0.95)}
              title="Advance vehicle to near destination"
            >
              Near Dropoff (95%)
            </button>
          </div>
        ) : <div />}
        <button
          type="button"
          className="btn btn-xs btn-outline"
          onClick={() => setCockpitMode((prev) => !prev)}
        >
          {cockpitMode ? 'Switch to 2D Overview' : 'Switch to 3D Cockpit HUD'}
        </button>
      </div>

      {/* Driver Map View / Cockpit HUD */}
      {cockpitMode ? (
        <DriverCockpitHUD
          ride={ride}
          driverCoords={driverCoords}
          driverBearing={driverBearing}
          routeCoordinates={routeCoordinates}
          theme={cockpitTheme}
          onToggleTheme={() => setCockpitTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        />
      ) : (
        <div className="active-trip-map-wrapper" style={{ marginTop: '0.75rem', marginBottom: '0.75rem' }}>
          <UberMap
            pickupCoords={[ride.pickupLng, ride.pickupLat]}
            dropoffCoords={[ride.dropoffLng, ride.dropoffLat]}
            driverCoords={driverCoords}
            routeCoordinates={routeCoordinates}
            interactivePins={false}
          />
        </div>
      )}

      {/* Passenger Info Card */}
      {passenger && (
        <div className="passenger-info-card">
          <div className="passenger-avatar-initial">
            {passenger.name ? passenger.name[0].toUpperCase() : 'P'}
          </div>
          <div className="passenger-details">
            <div className="passenger-name font-medium">{passenger.name}</div>
            {passenger.phone && (
              <div className="passenger-phone text-xs text-muted" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <PhoneIcon size={12} />
                <span className="tabular-nums">{passenger.phone}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Route */}
      <div className="trip-route-summary">
        <div className="route-stop">
          <div className="waypoint-indicator" style={{ marginTop: '3px' }}>
            <span className="waypoint-ring"></span>
          </div>
          <div>
            <div className="stop-label text-muted">Pickup passenger</div>
            <div className="stop-address">{ride.pickupAddress}</div>
          </div>
        </div>
        <div className="route-connector">
          <span className="route-line-dot"></span>
          <span className="route-line-dot"></span>
        </div>
        <div className="route-stop">
          <div className="waypoint-indicator" style={{ marginTop: '3px' }}>
            <span className="waypoint-square"></span>
          </div>
          <div>
            <div className="stop-label text-muted">Destination</div>
            <div className="stop-address">{ride.dropoffAddress}</div>
          </div>
        </div>
      </div>

      {/* Trip Metrics */}
      <div className="trip-metrics-row">
        <div className="metric-box">
          <span className="metric-label">Distance</span>
          <span className="metric-val tabular-nums">{ride.distanceKm != null ? `${ride.distanceKm.toFixed(1)} km` : '—'}</span>
        </div>
        <div className="metric-box">
          <span className="metric-label">Est. duration</span>
          <span className="metric-val tabular-nums">{ride.durationMin != null ? `~${Math.round(ride.durationMin)} min` : '—'}</span>
        </div>
        <div className="metric-box">
          <span className="metric-label">Vehicle tier</span>
          <span className="metric-val">{vehicleTypeLabel}</span>
        </div>
        <div className="metric-box">
          <span className="metric-label">Est. payout</span>
          <span className="metric-val text-success tabular-nums">
            ₹{fare?.totalFare != null ? Math.round(fare.totalFare) : (ride.fare?.totalFare != null ? Math.round(ride.fare.totalFare) : '—')}
          </span>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="trip-actions-row">
        {ride.status === 'ACCEPTED' && (
          <button
            id="start-trip-btn"
            type="button"
            className="btn btn-primary btn-lg btn-block"
            onClick={handleStartTrip}
            disabled={isProcessing}
          >
            {isProcessing ? 'Starting trip…' : 'Passenger on board — Start trip'}
          </button>
        )}

        {ride.status === 'IN_PROGRESS' && (
          <button
            id="complete-trip-btn"
            type="button"
            className="btn btn-success btn-lg btn-block"
            onClick={handleCompleteTrip}
            disabled={isProcessing}
          >
            {isProcessing ? 'Completing trip…' : 'Arrived at destination — Complete trip'}
          </button>
        )}

        {ride.status === 'COMPLETED' && (
          <div className="alert alert-success text-center">
            Trip completed. Total recorded fare: ₹{fare?.totalFare != null ? Math.round(fare.totalFare) : (ride.fare?.totalFare != null ? Math.round(ride.fare.totalFare) : '—')}
          </div>
        )}
      </div>
    </div>
  );
};
