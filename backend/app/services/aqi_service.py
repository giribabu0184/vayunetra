"""Official Indian National Air Quality Index (CPCB NAQI) calculator.

Reference:
Central Pollution Control Board (CPCB), "National Air Quality Index" (2014).
Uses 24-hr averages for PM2.5, PM10, NO2, SO2, NH3, Pb and 8-hr/1-hr for CO & O3.
Sub-index formula: I_p = ((I_hi - I_lo) / (B_hi - B_lo)) * (C_p - B_lo) + I_lo
"""

from typing import Dict, List, Literal, Optional, Tuple

from app.schemas import AQIBreakdown

# Breakpoint format: (C_lo, C_hi, I_lo, I_hi)
CPCB_BREAKPOINTS: Dict[str, List[Tuple[float, float, int, int]]] = {
    "pm25": [
        (0.0, 30.0, 0, 50),
        (30.0, 60.0, 51, 100),
        (60.0, 90.0, 101, 200),
        (90.0, 120.0, 201, 300),
        (120.0, 250.0, 301, 400),
        (250.0, 500.0, 401, 500),
    ],
    "pm10": [
        (0.0, 50.0, 0, 50),
        (50.0, 100.0, 51, 100),
        (100.0, 250.0, 101, 200),
        (250.0, 350.0, 201, 300),
        (350.0, 430.0, 301, 400),
        (430.0, 1000.0, 401, 500),
    ],
    "no2": [
        (0.0, 40.0, 0, 50),
        (40.0, 80.0, 51, 100),
        (80.0, 180.0, 101, 200),
        (180.0, 280.0, 201, 300),
        (280.0, 400.0, 301, 400),
        (400.0, 1000.0, 401, 500),
    ],
    "so2": [
        (0.0, 40.0, 0, 50),
        (40.0, 80.0, 51, 100),
        (80.0, 380.0, 101, 200),
        (380.0, 800.0, 201, 300),
        (800.0, 1600.0, 301, 400),
        (1600.0, 2500.0, 401, 500),
    ],
    "co": [  # mg/m3 (8-hr)
        (0.0, 1.0, 0, 50),
        (1.0, 2.0, 51, 100),
        (2.0, 10.0, 101, 200),
        (10.0, 17.0, 201, 300),
        (17.0, 34.0, 301, 400),
        (34.0, 100.0, 401, 500),
    ],
    "o3": [  # ug/m3 (8-hr)
        (0.0, 50.0, 0, 50),
        (50.0, 100.0, 51, 100),
        (100.0, 168.0, 101, 200),
        (168.0, 208.0, 201, 300),
        (208.0, 748.0, 301, 400),
        (748.0, 1200.0, 401, 500),
    ],
    "nh3": [
        (0.0, 200.0, 0, 50),
        (200.0, 400.0, 51, 100),
        (400.0, 800.0, 101, 200),
        (800.0, 1200.0, 201, 300),
        (1200.0, 1800.0, 301, 400),
        (1800.0, 3000.0, 401, 500),
    ],
    "pb": [
        (0.0, 0.5, 0, 50),
        (0.5, 1.0, 51, 100),
        (1.0, 2.0, 101, 200),
        (2.0, 3.0, 201, 300),
        (3.0, 3.5, 301, 400),
        (3.5, 10.0, 401, 500),
    ],
}

ALL_CPCB_POLLUTANTS = ["pm25", "pm10", "no2", "so2", "co", "o3", "nh3", "pb"]


def compute_sub_index(pollutant: str, concentration: Optional[float]) -> Optional[int]:
    """Compute CPCB sub-index using linear interpolation and official rounding."""
    if concentration is None or concentration < 0:
        return None
    table = CPCB_BREAKPOINTS.get(pollutant.lower())
    if not table:
        return None

    c_val = float(concentration)
    for b_lo, b_hi, i_lo, i_hi in table:
        if c_val <= b_hi:
            if b_hi == b_lo:
                return i_hi
            sub = ((i_hi - i_lo) / (b_hi - b_lo)) * (c_val - b_lo) + i_lo
            return int(round(sub))
    return 500


def get_aqi_category(aqi_val: Optional[int]) -> Tuple[str, str]:
    """Return official CPCB AQI category name and semantic color."""
    if aqi_val is None:
        return "Unavailable", "#64748b"
    if aqi_val <= 50:
        return "Good", "#15803d"
    if aqi_val <= 100:
        return "Satisfactory", "#65a30d"
    if aqi_val <= 200:
        return "Moderately Polluted", "#d97706"
    if aqi_val <= 300:
        return "Poor", "#ea580c"
    if aqi_val <= 400:
        return "Very Poor", "#dc2626"
    return "Severe", "#7f1d1d"


AQI_PLAIN_DESCRIPTIONS: Dict[str, str] = {
    "Good": "Air quality is clean with minimal health impact; comfortable for normal outdoor activities.",
    "Satisfactory": "Air quality is acceptable for most people; unusually sensitive individuals may feel mild discomfort.",
    "Moderately Polluted": "People with asthma, lung or heart conditions, children, and older adults may experience breathing discomfort.",
    "Poor": "Most people may notice breathing discomfort during prolonged outdoor exertion; sensitive groups should cut back.",
    "Very Poor": "Unhealthy air quality; prolonged exposure may trigger respiratory symptoms across the general public.",
    "Severe": "Hazardous air quality; minimize outdoor exposure and follow preventive clinical advice.",
    "Unavailable": "Air quality category cannot be determined because valid pollutant readings are unavailable.",
}

POLLUTANT_PLAIN_NAMES: Dict[str, str] = {
    "PM25": "fine particles (PM2.5)",
    "PM10": "coarse dust particles (PM10)",
    "NO2": "nitrogen dioxide (NO2)",
    "SO2": "sulfur dioxide (SO2)",
    "CO": "carbon monoxide (CO)",
    "O3": "ground-level ozone (O3)",
    "NH3": "ammonia (NH3)",
    "PB": "lead (Pb)",
}


def get_aqi_plain_explanation(
    category: str,
    driving_pollutant: Optional[str],
    is_partial: bool,
    context_label: Literal["current", "forecast"] = "current",
) -> str:
    """Return a plain-language explanation of what the AQI category and main pollutant mean."""
    base = AQI_PLAIN_DESCRIPTIONS.get(category, AQI_PLAIN_DESCRIPTIONS["Unavailable"])
    if category == "Unavailable":
        return base

    driver_text = ""
    if driving_pollutant:
        human_pol = POLLUTANT_PLAIN_NAMES.get(driving_pollutant.upper(), driving_pollutant.upper())
        driver_text = f" Main driver: {human_pol}."

    scope_text = (
        " This is a next-hour AI forecast estimate based on predicted PM2.5 and PM10, not an official station AQI."
        if context_label == "forecast"
        else (
            " Calculated as a partial estimate because fewer than 3 CPCB pollutants are available."
            if is_partial
            else " Meets CPCB multi-pollutant calculation criteria."
        )
    )
    return f"{base}{driver_text}{scope_text}"


def calculate_indian_aqi(
    pm25: Optional[float] = None,
    pm10: Optional[float] = None,
    no2: Optional[float] = None,
    so2: Optional[float] = None,
    co: Optional[float] = None,
    o3: Optional[float] = None,
    nh3: Optional[float] = None,
    pb: Optional[float] = None,
    context_label: Literal["current", "forecast"] = "current",
) -> AQIBreakdown:
    """Calculate overall or partial/estimated Indian AQI per CPCB rules.

    Official CPCB NAQI requires at least 3 pollutants with at least one of PM2.5 or PM10.
    When fewer than 3 pollutants are available, VayuNetra computes an explicitly
    labelled Estimated / Partial AQI from the available sub-indices.
    """
    inputs = {
        "pm25": pm25,
        "pm10": pm10,
        "no2": no2,
        "so2": so2,
        "co": co,
        "o3": o3,
        "nh3": nh3,
        "pb": pb,
    }
    sub_indices: Dict[str, int] = {}
    for pol in ALL_CPCB_POLLUTANTS:
        idx = compute_sub_index(pol, inputs[pol])
        if idx is not None:
            sub_indices[pol] = idx

    available = list(sub_indices.keys())
    missing = [p for p in ALL_CPCB_POLLUTANTS if p not in sub_indices]

    if not sub_indices:
        cat, color = get_aqi_category(None)
        return AQIBreakdown(
            estimated_aqi=None,
            category=cat,
            color=color,
            is_partial_estimate=True,
            driving_pollutant=None,
            sub_indices={},
            available_pollutants=[],
            missing_pollutants=missing,
            methodology_note="No valid pollutant readings available for CPCB AQI calculation.",
            plain_language_summary=get_aqi_plain_explanation(cat, None, True, context_label),
        )

    driving_pollutant = max(sub_indices, key=lambda k: sub_indices[k])
    aqi_val = sub_indices[driving_pollutant]
    cat, color = get_aqi_category(aqi_val)

    has_pm = "pm25" in sub_indices or "pm10" in sub_indices
    meets_official_min = len(sub_indices) >= 3 and has_pm
    is_partial = not meets_official_min

    prefix = "Forecast " if context_label == "forecast" else ""
    if is_partial:
        note = (
            f"{prefix}Estimated/Partial AQI computed from {len(sub_indices)} pollutant(s) "
            f"({', '.join(p.upper() for p in available)}). Official CPCB NAQI requires at least 3 "
            "pollutants including PM2.5 or PM10 over standard averaging periods."
        )
    else:
        note = (
            f"{prefix}CPCB NAQI computed across {len(sub_indices)} pollutants "
            f"({', '.join(p.upper() for p in available)}); maximum sub-index determines AQI."
        )

    return AQIBreakdown(
        estimated_aqi=aqi_val,
        category=cat,
        color=color,
        is_partial_estimate=is_partial,
        driving_pollutant=driving_pollutant.upper(),
        sub_indices=sub_indices,
        available_pollutants=[p.upper() for p in available],
        missing_pollutants=[p.upper() for p in missing],
        methodology_note=note,
        plain_language_summary=get_aqi_plain_explanation(
            cat, driving_pollutant.upper(), is_partial, context_label
        ),
    )
