# Low-Cost Hardware Sensor Setup & Validation

## Reference Bill of Materials (Indicative)
- **Microcontroller:** ESP32 DevKit v1
- **Particulate Matter Sensor:** Plantower PMS5003 or Nova SDS011
- **Temperature & Humidity:** DHT22 or BME280
- **Power & Enclosure:** 5V USB regulated supply, jumper wires, ventilated rain-shielded enclosure

> **Budget & Calibration Disclaimer:** While a basic prototype node targets approximately **₹3,000 or less** subject to local component availability, a higher-grade PMS sensor and weatherproof housing can exceed ₹3,000. Low-cost optical PM sensors are sensitive to high relative humidity (>75%) and require co-located calibration against regulatory CPCB reference stations.

## JSON Payload Format
See [`../sensor/example_sensor_payload.json`](../sensor/example_sensor_payload.json) and [`../sensor/sensor_schema.json`](../sensor/sensor_schema.json).

## Validation Engine
VayuNetra matches incoming sensor observations against stored ML predictions only when timestamps fall within the configured tolerance window (default ±35 minutes), computing PM2.5/PM10 MAE, RMSE, and empirical conformal interval coverage, exportable via `GET /api/sensors/validation/csv`.
