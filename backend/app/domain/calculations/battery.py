"""Battery and flight estimations (initial simplified model).

IMPORTANT: these formulas are DEMO estimations for the prototype. They must
be calibrated with validated consumption curves in Phase 6/7 of the roadmap.
"""

import math


def estimate_flight_minutes(distance_km: float, cruise_speed_kmh: float) -> float:
    """Estimated flight time in minutes for a distance at cruise speed."""
    if cruise_speed_kmh <= 0:
        raise ValueError("cruise_speed_kmh must be positive")
    return (distance_km / cruise_speed_kmh) * 60


def estimate_battery_pct(flight_minutes: float, autonomy_minutes: float) -> float:
    """Estimated battery consumption percentage.

    Linear model over the nominal autonomy (0% at the end of autonomy).
    To be replaced by a discharge-curve model in later phases.
    """
    if autonomy_minutes <= 0:
        raise ValueError("autonomy_minutes must be positive")
    return min(100.0, (flight_minutes / autonomy_minutes) * 100)


def estimate_energy_wh(battery_wh: float, battery_pct_used: float) -> float:
    """Estimated energy consumption in Wh for a given battery percentage."""
    return battery_wh * battery_pct_used / 100


def can_cover_route(distance_km: float, cruise_speed_kmh: float, autonomy_minutes: float) -> bool:
    """Whether the aircraft autonomy covers the estimated flight time."""
    flight_minutes = estimate_flight_minutes(distance_km, cruise_speed_kmh)
    return flight_minutes <= autonomy_minutes


def can_carry_payload(payload_kg: float, capacity_kg: float) -> bool:
    """Whether the payload fits within the aircraft capacity."""
    return payload_kg <= capacity_kg