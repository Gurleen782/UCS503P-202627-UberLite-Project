import React from 'react';

interface MapPinProps {
  type: 'pickup' | 'dropoff' | 'driver';
  label?: string;
}

export const MapPin: React.FC<MapPinProps> = ({ type, label }) => {
  if (type === 'pickup') {
    return (
      <div className="uber-map-pin-wrapper pickup" title={label || 'Pickup Location'}>
        <div className="uber-map-pin-bubble pickup-bubble">
          <span className="uber-map-pin-core pickup-core" />
        </div>
        <div className="uber-map-pin-pulse" />
      </div>
    );
  }

  if (type === 'dropoff') {
    return (
      <div className="uber-map-pin-wrapper dropoff" title={label || 'Dropoff Location'}>
        <div className="uber-map-pin-bubble dropoff-bubble">
          <span className="uber-map-pin-core dropoff-core" />
        </div>
      </div>
    );
  }

  // Driver vehicle marker (top-down view pointing North = 0 deg)
  return (
    <div className="uber-map-pin-wrapper driver" title={label || 'Driver Location'}>
      <div className="uber-map-driver-disc">
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          style={{ display: 'block' }}
        >
          {/* Tires */}
          <rect x="4.5" y="4" width="2" height="4" rx="1" fill="#1e293b" />
          <rect x="17.5" y="4" width="2" height="4" rx="1" fill="#1e293b" />
          <rect x="4.5" y="16" width="2" height="4" rx="1" fill="#1e293b" />
          <rect x="17.5" y="16" width="2" height="4" rx="1" fill="#1e293b" />
          {/* Vehicle Body */}
          <rect x="6" y="2" width="12" height="20" rx="4" fill="#0f172a" />
          {/* Front Windshield */}
          <path d="M7.5 7C7.5 5.89543 8.39543 5 9.5 5H14.5C15.6046 5 16.5 5.89543 16.5 7V9.5H7.5V7Z" fill="#38bdf8" />
          {/* Roof */}
          <rect x="8" y="9.5" width="8" height="5" fill="#1e293b" />
          {/* Rear Window */}
          <path d="M7.5 15.5H16.5V17C16.5 17.8284 15.8284 18.5 15 18.5H9C8.17157 18.5 7.5 17.8284 7.5 17V15.5Z" fill="#475569" />
          {/* Headlights */}
          <circle cx="8" cy="2.8" r="0.8" fill="#fef08a" />
          <circle cx="16" cy="2.8" r="0.8" fill="#fef08a" />
        </svg>
      </div>
    </div>
  );
};

/**
 * Creates DOM elements for MapLibre Marker instances
 */
export function createMapPinElement(type: 'pickup' | 'dropoff' | 'driver'): HTMLDivElement {
  const wrapper = document.createElement('div');
  wrapper.className = `uber-map-pin-wrapper ${type}`;

  if (type === 'pickup') {
    wrapper.innerHTML = `
      <div class="uber-map-pin-bubble pickup-bubble">
        <span class="uber-map-pin-core pickup-core"></span>
      </div>
      <div class="uber-map-pin-pulse"></div>
    `;
  } else if (type === 'dropoff') {
    wrapper.innerHTML = `
      <div class="uber-map-pin-bubble dropoff-bubble">
        <span class="uber-map-pin-core dropoff-core"></span>
      </div>
    `;
  } else {
    wrapper.innerHTML = `
      <div class="uber-map-driver-disc">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style="display:block;">
          <rect x="4.5" y="4" width="2" height="4" rx="1" fill="#1e293b" />
          <rect x="17.5" y="4" width="2" height="4" rx="1" fill="#1e293b" />
          <rect x="4.5" y="16" width="2" height="4" rx="1" fill="#1e293b" />
          <rect x="17.5" y="16" width="2" height="4" rx="1" fill="#1e293b" />
          <rect x="6" y="2" width="12" height="20" rx="4" fill="#0f172a" />
          <path d="M7.5 7C7.5 5.89543 8.39543 5 9.5 5H14.5C15.6046 5 16.5 5.89543 16.5 7V9.5H7.5V7Z" fill="#38bdf8" />
          <rect x="8" y="9.5" width="8" height="5" fill="#1e293b" />
          <path d="M7.5 15.5H16.5V17C16.5 17.8284 15.8284 18.5 15 18.5H9C8.17157 18.5 7.5 17.8284 7.5 17V15.5Z" fill="#475569" />
          <circle cx="8" cy="2.8" r="0.8" fill="#fef08a" />
          <circle cx="16" cy="2.8" r="0.8" fill="#fef08a" />
        </svg>
      </div>
    `;
  }

  return wrapper;
}
