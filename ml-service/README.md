![ML service banner](./reports/figures/banner.svg)

# ML Service

This service predicts a household's average power draw for the next hour. It learns from about four years of smart-meter readings and uses recent readings, rolling averages, and the time of day and week.

## Try a prediction

Open the `ml-service` directory in your terminal and run these commands.

```powershell
python -m pip install -r requirements.txt
python -m src.ml.predict --lag-1 1.25 --lag-2 1.10 --lag-3 1.05 --lag-24 1.30 --rolling-3h 1.13 --rolling-24h 1.22 --hour 18 --day-of-week 2 --model-path models/random_forest_tuned.joblib
```

The example forecasts about **1.58 kW** for the next hour.

## Run the API, tests, or training

Run the command for the task you want from the same directory.

| Task | Command |
| --- | --- |
| Start the API and open [its interactive docs](http://127.0.0.1:8000/docs) | `python -m uvicorn src.api.main:app` |
| Run the automated tests | `python -m unittest discover -s tests -v` |
| Train and compare models | `python scripts/train_model.py` |
| Tune the Random Forest | `python scripts/tune_model.py` |

## Model results

The tuned Random Forest had an average absolute test error of **0.324 kW**, about **13% lower** than reusing the latest reading as the forecast.

- [Actual vs. predicted power](./reports/figures/model_comparison_actual_vs_predicted.png)
- [Model comparison chart](./reports/figures/model_mae_comparison_all_models.png)
- [Full experiment report](./reports/final_experiment_summary.md)
- [Conference paper draft](./reports/conference_paper_draft.md)
