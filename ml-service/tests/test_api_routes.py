"""Integration and contract tests for the FastAPI Energy Consumption Prediction API."""

from datetime import datetime
import math
import unittest

from fastapi.testclient import TestClient
import pandas as pd

from src.api.main import app, create_app
from src.api.service import EnergyAPIService, compute_features_from_history
from src.ml.features import HOURLY_FEATURE_COLUMNS, create_hourly_features


class LiveApiRouteTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)

    def test_health_reports_liveness_and_readiness(self):
        response = self.client.get("/health")
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["status"], "ok")
        self.assertTrue(body["model_loaded"])
        self.assertTrue(body["dataset_available"])

    def test_model_info_reports_ready_model_without_local_paths(self):
        response = self.client.get("/model-info")
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["status"], "ready")
        self.assertTrue(body["prediction_available"])
        self.assertEqual(body["model_name"], "RandomForestRegressor_Tuned")
        self.assertEqual(body["target_unit"], "kW")
        self.assertEqual(body["horizon"], "next_1_hour")
        self.assertEqual(len(body["features"]), 8)
        self.assertEqual([f["name"] for f in body["features"]], HOURLY_FEATURE_COLUMNS)
        self.assertNotIn("D:\\", response.text)
        self.assertNotIn("C:\\", response.text)

    def test_predict_returns_valid_next_hour_forecast(self):
        payload = {
            "lag_1": 1.25,
            "lag_2": 1.10,
            "lag_3": 1.05,
            "lag_24": 1.30,
            "rolling_mean_3h": 1.13,
            "rolling_mean_24h": 1.22,
            "hour": 18,
            "day_of_week": 2,
        }
        response = self.client.post("/predict", json=payload)
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["unit"], "kW")
        self.assertEqual(body["horizon"], "next_1_hour")
        self.assertTrue(math.isfinite(body["prediction_kw"]))
        self.assertGreaterEqual(body["prediction_kw"], 0.0)
        self.assertEqual(body["persistence_baseline_kw"], 1.25)
        self.assertIn(body["load_level"], {"low", "moderate", "high", "peak"})
        self.assertLessEqual(body["confidence_band"]["lower_kw"], body["prediction_kw"])
        self.assertGreaterEqual(body["confidence_band"]["upper_kw"], body["prediction_kw"])

    def test_predict_rejects_invalid_domain_inputs(self):
        bad_payloads = [
            {"lag_1": -0.5, "lag_2": 1.0, "lag_3": 1.0, "lag_24": 1.0, "rolling_mean_3h": 1.0, "rolling_mean_24h": 1.0, "hour": 10, "day_of_week": 1},
            {"lag_1": 1.0, "lag_2": 1.0, "lag_3": 1.0, "lag_24": 1.0, "rolling_mean_3h": 1.0, "rolling_mean_24h": 1.0, "hour": 24, "day_of_week": 1},
            {"lag_1": 1.0, "lag_2": 1.0, "lag_3": 1.0, "lag_24": 1.0, "rolling_mean_3h": 1.0, "rolling_mean_24h": 1.0, "hour": 10, "day_of_week": 7},
            {"lag_1": 1.0},
        ]
        for bad in bad_payloads:
            resp = self.client.post("/predict", json=bad)
            self.assertEqual(resp.status_code, 422)

    def test_predict_from_history_matches_training_feature_engineering(self):
        # Verify compute_features_from_history matches create_hourly_features
        timestamps = pd.date_range("2024-05-01 00:00:00", periods=25, freq="1h")
        powers = [0.8 + 0.05 * i for i in range(25)]
        df = pd.DataFrame({"timestamp": timestamps, "global_active_power": powers})
        engineered = create_hourly_features(df)
        expected_row = engineered.iloc[0]

        computed = compute_features_from_history(timestamps[23].to_pydatetime(), powers[:24])
        for col in HOURLY_FEATURE_COLUMNS:
            self.assertAlmostEqual(float(getattr(computed, col)), float(expected_row[col]), places=5)

        response = self.client.post(
            "/predict/from-history",
            json={
                "observation_timestamp": "2010-11-26T18:00:00",
                "hourly_power_kw": powers[:24],
            },
        )
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["observation_timestamp"], "2010-11-26T18:00:00")
        self.assertEqual(body["target_timestamp"], "2010-11-26T19:00:00")
        self.assertTrue(math.isfinite(body["prediction_kw"]))

    def test_predict_from_history_rejects_insufficient_readings(self):
        response = self.client.post(
            "/predict/from-history",
            json={
                "observation_timestamp": "2010-11-26T18:00:00",
                "hourly_power_kw": [1.0] * 10,
            },
        )
        self.assertEqual(response.status_code, 422)

    def test_predict_batch_returns_multiple_predictions(self):
        item = {
            "lag_1": 1.25,
            "lag_2": 1.10,
            "lag_3": 1.05,
            "lag_24": 1.30,
            "rolling_mean_3h": 1.13,
            "rolling_mean_24h": 1.22,
            "hour": 18,
            "day_of_week": 2,
        }
        response = self.client.post("/predict/batch", json={"items": [item, item]})
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["count"], 2)
        self.assertEqual(len(body["predictions"]), 2)

    def test_data_summary_and_hourly_and_sample_window_endpoints(self):
        summary_resp = self.client.get("/data/summary")
        self.assertEqual(summary_resp.status_code, 200)
        summary = summary_resp.json()
        self.assertEqual(summary["hourly_observations"], 34589)
        self.assertEqual(summary["feature_samples"], 34565)
        self.assertEqual(len(summary["hourly_profile"]), 24)
        self.assertEqual(len(summary["weekday_profile"]), 7)
        self.assertEqual(len(summary["chronological_splits"]), 3)

        hourly_resp = self.client.get("/data/hourly?offset=0&limit=24&step=1")
        self.assertEqual(hourly_resp.status_code, 200)
        hourly = hourly_resp.json()
        self.assertEqual(hourly["returned"], 24)
        self.assertEqual(hourly["total_matching"], 34589)

        bad_range = self.client.get("/data/hourly?start=2010-11-26T00:00:00&end=2009-01-01T00:00:00")
        self.assertEqual(bad_range.status_code, 422)

        win_resp = self.client.get("/data/sample-window?split=test&index=0")
        self.assertEqual(win_resp.status_code, 200)
        win = win_resp.json()
        self.assertEqual(len(win["history_24h"]), 24)
        self.assertEqual(win["total_in_split"], 5185)
        self.assertGreaterEqual(win["actual_next_hour_kw"], 0.0)

        oob_resp = self.client.get("/data/sample-window?split=test&index=99999")
        self.assertEqual(oob_resp.status_code, 404)

    def test_metrics_endpoints_return_benchmarks_tuning_predictions_and_importance(self):
        models_resp = self.client.get("/metrics/models")
        self.assertEqual(models_resp.status_code, 200)
        models_body = models_resp.json()
        self.assertEqual(len(models_body["models"]), 4)
        self.assertEqual(models_body["models"][0]["model_key"], "random_forest_tuned")
        self.assertTrue(models_body["models"][0]["is_selected"])

        tuning_resp = self.client.get("/metrics/tuning")
        self.assertEqual(tuning_resp.status_code, 200)
        tuning_body = tuning_resp.json()
        self.assertEqual(tuning_body["total_candidates"], 20)
        self.assertEqual(tuning_body["best_candidate_id"], 14)

        preds_resp = self.client.get("/metrics/predictions?offset=0&limit=48")
        self.assertEqual(preds_resp.status_code, 200)
        preds_body = preds_resp.json()
        self.assertEqual(preds_body["total_samples"], 5185)
        self.assertEqual(preds_body["returned"], 48)

        fi_resp = self.client.get("/metrics/feature-importance")
        self.assertEqual(fi_resp.status_code, 200)
        fi_body = fi_resp.json()
        self.assertEqual(len(fi_body["features"]), 8)
        self.assertEqual(fi_body["features"][0]["feature"], "lag_1")

    def test_openapi_documents_all_routes(self):
        response = self.client.get("/openapi.json")
        self.assertEqual(response.status_code, 200)
        paths = response.json()["paths"]
        expected = [
            "/health",
            "/model-info",
            "/predict",
            "/predict/from-history",
            "/predict/batch",
            "/data/summary",
            "/data/hourly",
            "/data/sample-window",
            "/metrics/models",
            "/metrics/tuning",
            "/metrics/predictions",
            "/metrics/feature-importance",
        ]
        for route in expected:
            self.assertIn(route, paths)


class UnavailableModelApiTests(unittest.TestCase):
    def setUp(self):
        disabled_service = EnergyAPIService(allow_model_load=False)
        self.client = TestClient(create_app(energy_service=disabled_service))

    def test_unavailable_model_returns_503_on_prediction_routes(self):
        health = self.client.get("/health")
        self.assertEqual(health.status_code, 200)
        self.assertFalse(health.json()["model_loaded"])

        info = self.client.get("/model-info")
        self.assertEqual(info.status_code, 200)
        self.assertEqual(info.json()["status"], "unavailable")
        self.assertFalse(info.json()["prediction_available"])

        payload = {
            "lag_1": 1.25,
            "lag_2": 1.10,
            "lag_3": 1.05,
            "lag_24": 1.30,
            "rolling_mean_3h": 1.13,
            "rolling_mean_24h": 1.22,
            "hour": 18,
            "day_of_week": 2,
        }
        pred = self.client.post("/predict", json=payload)
        self.assertEqual(pred.status_code, 503)
        self.assertNotIn("traceback", pred.text.lower())

        hist_pred = self.client.post(
            "/predict/from-history",
            json={"observation_timestamp": "2010-11-26T18:00:00", "hourly_power_kw": [1.0] * 24},
        )
        self.assertEqual(hist_pred.status_code, 503)

        fi = self.client.get("/metrics/feature-importance")
        self.assertEqual(fi.status_code, 503)


if __name__ == "__main__":
    unittest.main()
