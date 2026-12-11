![Energy Consumption AI banner](./banner.svg)

# Energy Consumption AI

Predict how much power a household will draw, on average, over the next hour. The model uses past smart-meter readings and returns a forecast in kilowatts (kW).

## Try it

From the repository root, install the Python dependencies and run the example with the included model.

```powershell
cd ml-service
python -m pip install -r requirements.txt
python -m src.ml.predict --lag-1 1.25 --lag-2 1.10 --lag-3 1.05 --lag-24 1.30 --rolling-3h 1.13 --rolling-24h 1.22 --hour 18 --day-of-week 2 --model-path models/random_forest_tuned.joblib
```

The example forecasts about **1.58 kW** for the next hour.

## Explore the project

- [Dashboard setup](./frontend/README.md) to try forecasts in your browser.
- [ML service guide](./ml-service/README.md) for the API, training commands, and model results.
- [Research paper](./research/README.md) for the revised PDF.
- [Experiment report](./ml-service/reports/final_experiment_summary.md) for the full results.
- [Presentation guide](./manual.html) for a project walkthrough.
