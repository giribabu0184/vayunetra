"""CLI script to collect real weather/AQ observations into backend/data/raw/."""

import asyncio
from datetime import datetime, timezone
from pathlib import Path
import sys

import pandas as pd

BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))

from app.config import DATA_DIR, get_settings  # noqa: E402
from app.database import SessionLocal, init_db  # noqa: E402
from app.services.aq_data_service import fetch_openaq_stations  # noqa: E402
from app.services.weather_service import fetch_nasa_power_hourly, fetch_open_meteo  # noqa: E402


async def collect() -> None:
    settings = get_settings()
    init_db()
    lat, lon = settings.DEFAULT_LATITUDE, settings.DEFAULT_LONGITUDE
    raw_dir = DATA_DIR / "raw"
    raw_dir.mkdir(parents=True, exist_ok=True)

    print(f"Collecting data for {settings.DEFAULT_LOCATION_NAME} ({lat}, {lon})...")

    snap, om_rows, om_err = await fetch_open_meteo(lat, lon, past_hours=120)
    if om_rows:
        df_om = pd.DataFrame(om_rows)
        df_om.to_csv(raw_dir / "open_meteo_hourly.csv", index=False)
        print(f"Saved {len(df_om)} Open-Meteo hourly rows.")
    else:
        print(f"Open-Meteo warning: {om_err}")

    nasa_rows, nasa_err = await fetch_nasa_power_hourly(lat, lon, days_back=7)
    if nasa_rows:
        df_nasa = pd.DataFrame(nasa_rows)
        df_nasa.to_csv(raw_dir / "nasa_power_hourly.csv", index=False)
        print(f"Saved {len(df_nasa)} NASA POWER hourly rows.")
    else:
        print(f"NASA POWER warning: {nasa_err}")

    stations, radius, aq_err = await fetch_openaq_stations(lat, lon)
    if stations:
        df_st = pd.DataFrame([s.model_dump() for s in stations])
        df_st.to_csv(raw_dir / "openaq_stations.csv", index=False)
        print(f"Discovered {len(df_st)} OpenAQ stations within {radius} km.")
    else:
        print(f"OpenAQ status: {aq_err}")

    with SessionLocal() as db:
        if snap:
            print(f"Latest Open-Meteo timestamp: {snap.timestamp.isoformat()}")
        print(f"Collection finished at {datetime.now(timezone.utc).isoformat()}")


if __name__ == "__main__":
    asyncio.run(collect())
