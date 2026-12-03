"""End-to-end API integration tests across FastAPI endpoints and SQLite."""

from datetime import datetime, timedelta, timezone
from unittest.mock import AsyncMock, patch


def test_health_endpoint(client):
    resp = client.get("/api/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["database_connected"] is True
    assert body["models_ready"] is True
    assert body["app_name"] == "VayuNetra"


def test_dashboard_and_predictions_synthetic_mode(client):
    resp = client.get("/api/dashboard/summary?mode=synthetic")
    assert resp.status_code == 200
    data = resp.json()
    assert data["current"]["data_mode"] == "SYNTHETIC"
    assert data["prediction"]["status"] == "ready"
    assert data["prediction"]["pm25"]["point_estimate"] >= 0.0
    assert data["history"]["count"] > 0

    perf = client.get("/api/predictions/model-performance")
    assert perf.status_code == 200
    assert perf.json()["models_ready"] is True
    assert len(perf.json()["models"]) >= 6


def test_invalid_coordinates_rejected(client):
    resp = client.get("/api/air-quality/current?lat=120.0&lon=81.0")
    assert resp.status_code == 422


def test_pnecare_settings_and_alerts(client):
    payload = {
        "enabled": True,
        "sensitivity_level": "asthma_sensitive",
        "in_app_notifications": True,
        "browser_notifications": False,
        "pm25_threshold": 20.0,
        "pm10_threshold": 40.0,
        "aqi_threshold": 50,
        "alert_on_predicted": True,
    }
    post_resp = client.post("/api/pnecare/settings", json=payload)
    assert post_resp.status_code == 200
    assert post_resp.json()["pm25_threshold"] == 20.0

    alerts_resp = client.get("/api/pnecare/alerts?mode=synthetic")
    assert alerts_resp.status_code == 200
    alerts_body = alerts_resp.json()
    assert "NOT a medical diagnosis" in alerts_body["medical_disclaimer"]

    test_resp = client.post("/api/pnecare/alerts/test")
    assert test_resp.status_code == 200
    assert test_resp.json()["alert"]["basis"] == "test"


def test_route_error_handling_when_osrm_unreachable(client):
    with patch("app.services.route_service.httpx.AsyncClient.get", new=AsyncMock(side_effect=RuntimeError("network down"))):
        resp = client.post(
            "/api/routes/alternatives",
            json={
                "start_lat": 16.35,
                "start_lon": 81.05,
                "end_lat": 16.43,
                "end_lon": 80.99,
                "travel_mode": "driving",
            },
        )
    assert resp.status_code == 200
    body = resp.json()
    assert body["service_available"] is False
    assert body["alternatives"] == []
    assert "OSRM service unavailable" in body["error_message"]


def test_sensor_ingestion_validation_and_csv(client):
    # Ensure a prediction exists first so we have a target_timestamp to match against
    pred_resp = client.get("/api/predictions/next-hour?mode=synthetic")
    assert pred_resp.status_code == 200
    target_ts = pred_resp.json()["target_timestamp_utc"]

    # Invalid sensor payload (negative PM2.5) must return 422
    bad_resp = client.post(
        "/api/sensors/ingest",
        json={
            "device_id": "VAYUNETRA_SENSOR_01",
            "timestamp": target_ts,
            "latitude": 16.35,
            "longitude": 81.05,
            "pm25": -12.0,
            "pm10": 50.0,
            "temperature": 30.0,
            "humidity": 60.0,
        },
    )
    assert bad_resp.status_code == 422

    # Valid matched sensor reading
    good_resp = client.post(
        "/api/sensors/ingest",
        json={
            "device_id": "VAYUNETRA_SENSOR_01",
            "timestamp": target_ts,
            "latitude": 16.35,
            "longitude": 81.05,
            "pm25": 35.2,
            "pm10": 58.4,
            "temperature": 30.1,
            "humidity": 62.0,
        },
    )
    assert good_resp.status_code == 201

    # Far out-of-window sensor reading (4 hours later) must NOT be falsely matched
    far_ts = (datetime.fromisoformat(target_ts.replace("Z", "+00:00")) + timedelta(hours=4)).astimezone(timezone.utc).isoformat()
    client.post(
        "/api/sensors/ingest",
        json={
            "device_id": "VAYUNETRA_SENSOR_01",
            "timestamp": far_ts,
            "latitude": 16.35,
            "longitude": 81.05,
            "pm25": 99.0,
            "pm10": 140.0,
            "temperature": 31.0,
            "humidity": 55.0,
        },
    )

    val_resp = client.get("/api/sensors/validation?tolerance_minutes=35")
    assert val_resp.status_code == 200
    val = val_resp.json()
    assert val["matched_pairs"] == 1
    assert val["pm25_mae"] is not None

    csv_resp = client.get("/api/sensors/validation/csv?tolerance_minutes=35")
    assert csv_resp.status_code == 200
    assert "text/csv" in csv_resp.headers["content-type"]
    assert "VAYUNETRA_SENSOR_01" in csv_resp.text


def test_openaq_latest_handles_sensors_id_schema_without_parameter():
    import asyncio
    from unittest.mock import MagicMock
    from app.schemas import StationInfo
    from app.services import aq_data_service

    aq_data_service._STATION_SENSOR_MAP["999001"] = {
        101: ("pm25", "µg/m³"),
        102: ("co", "ppb"),
    }
    aq_data_service._LATEST_CACHE.pop("999001", None)

    mock_resp = MagicMock()
    mock_resp.raise_for_status = MagicMock()
    mock_resp.json.return_value = {
        "results": [
            {
                "sensorsId": 101,
                "value": 41.5,
                "datetime": {"utc": "2026-12-01T08:00:00Z"},
            },
            {
                "sensorsId": 999,
                "parameter": None,
                "value": 5.0,
                "datetime": {"utc": "2026-12-01T08:00:00Z"},
            },
        ]
    }
    station = StationInfo(
        station_id="999001",
        name="Test Station",
        source="openaq-v3",
        latitude=16.35,
        longitude=81.05,
        distance_km=12.0,
    )
    with patch.object(aq_data_service.settings, "OPENAQ_API_KEY", "test-key"):
        with patch("app.services.aq_data_service.httpx.AsyncClient.get", new=AsyncMock(return_value=mock_resp)):
            parsed = asyncio.run(aq_data_service.fetch_openaq_latest_for_station(station))

    assert parsed["pm25"] == 41.5
    assert "timestamp" in parsed


def test_prediction_cold_start_with_single_real_observation(client, db_session):
    from app.models import AirQualityObservation

    db_session.add(
        AirQualityObservation(
            station_id="OPENAQ_TEST_1",
            station_name="Test APPCB",
            latitude=16.2,
            longitude=81.1,
            distance_km=18.0,
            timestamp=datetime.now(timezone.utc).replace(minute=0, second=0, microsecond=0),
            pm25=34.0,
            pm10=65.0,
            source="openaq-v3",
            data_mode="REAL",
        )
    )
    db_session.commit()

    # Auto mode should succeed in MIXED mode rather than failing with insufficient_data
    auto_resp = client.get("/api/predictions/next-hour?mode=auto")
    assert auto_resp.status_code == 200
    assert auto_resp.json()["status"] == "ready"
    assert auto_resp.json()["data_mode"] == "MIXED"

    # Strict real mode must still report insufficient_data when < 6 REAL rows exist
    real_resp = client.get("/api/predictions/next-hour?mode=real")
    assert real_resp.status_code == 200
    assert real_resp.json()["status"] == "insufficient_data"


def test_pnecare_triggers_pm10_and_aqi_alerts_without_pm25_spike(db_session):
    from app.schemas import CurrentAirQualityResponse, NextHourPredictionResponse, PneCareSettingsSchema
    from app.services.alert_service import evaluate_pnecare_alerts, update_preferences
    from app.services.aqi_service import calculate_indian_aqi

    update_preferences(
        db_session,
        PneCareSettingsSchema(
            enabled=True,
            sensitivity_level="general",
            in_app_notifications=True,
            browser_notifications=False,
            pm25_threshold=60.0,
            pm10_threshold=100.0,
            aqi_threshold=101,
            alert_on_predicted=False,
        ),
    )

    now = datetime.now(timezone.utc)
    aqi = calculate_indian_aqi(pm25=12.0, pm10=175.0)
    current = CurrentAirQualityResponse(
        location_name="Gudlavalleru Centre",
        latitude=16.35,
        longitude=81.05,
        data_mode="REAL",
        is_direct_local_station=False,
        monitoring_gap_notice="Regional station",
        last_updated_utc=now,
        pm25=12.0,
        pm10=175.0,
        aqi=aqi,
        nearest_stations=[],
        search_radius_km=25.0,
    )
    pred = NextHourPredictionResponse(
        status="insufficient_data",
        target_latitude=16.35,
        target_longitude=81.05,
        issued_at_utc=now,
        target_timestamp_utc=now + timedelta(hours=1),
        data_mode="REAL",
        trained_on_synthetic=True,
        confidence_level=0.90,
        conformal_calibrated=False,
        calibration_note="N/A",
    )
    res = evaluate_pnecare_alerts(db_session, current, pred)
    assert res.current_risk_level == "High"
    titles = [a.title for a in res.history]
    assert any("PM10" in t for t in titles)
    assert any("AQI" in t for t in titles)
