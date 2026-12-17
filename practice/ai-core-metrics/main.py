# House price training that reports its quality to SAP AI Core (MyBTP practice version)
import os
from datetime import datetime
import pandas as pd
from sklearn.tree import DecisionTreeRegressor
from sklearn.model_selection import KFold, train_test_split
from sklearn.inspection import permutation_importance
import joblib
from ai_core_sdk.models import Metric, MetricTag, MetricCustomInfo, MetricLabel
from ai_core_sdk.tracking import Tracking

tracker = Tracking()  # sends metrics of this execution to SAP AI Core
depth = int(os.getenv('DT_MAX_DEPTH', '8'))

df = pd.read_csv('/app/data/train.csv')
X, y = df.drop('target', axis=1), df['target']
tracker.log_metrics(metrics=[Metric(name='N_observations', value=float(len(df)), timestamp=datetime.utcnow())])

# validation: one R2 value per fold, numbered with step
train_x, test_x, train_y, test_y = train_test_split(X, y, test_size=0.3, random_state=31)
for step, (tr, va) in enumerate(KFold(n_splits=5).split(train_x), start=1):
    m = DecisionTreeRegressor(max_depth=depth, random_state=31).fit(train_x.iloc[tr], train_y.iloc[tr])
    r2 = m.score(train_x.iloc[va], train_y.iloc[va])
    tracker.log_metrics(metrics=[Metric(name='(Val) Fold R2', value=float(r2), timestamp=datetime.utcnow(), step=step,
                                        labels=[MetricLabel(name='metrics.ai.sap.com/Artifact.name', value='housepricemodel')])])
    print(f'Fold {step} R2: {r2}')

model = DecisionTreeRegressor(max_depth=depth, random_state=31).fit(train_x, train_y)
test_r2 = model.score(test_x, test_y)
# a metric labelled with the output artifact name is shown on the model too
tracker.log_metrics(metrics=[Metric(name='Test data R2', value=float(test_r2), timestamp=datetime.utcnow(),
                                    labels=[MetricLabel(name='metrics.ai.sap.com/Artifact.name', value='housepricemodel')])])
print(f'Test data R2: {test_r2}')

# custom info: any JSON text, here the feature importance
imp = permutation_importance(model, test_x, test_y, n_repeats=5, random_state=31)
brief = {c: round(float(v), 4) for c, v in sorted(zip(X.columns, imp.importances_mean), key=lambda p: -p[1])[:6]}
tracker.set_custom_info(custom_info=[MetricCustomInfo(name='Feature Importance (brief)', value=str(brief))])

os.makedirs('/app/model', exist_ok=True)
joblib.dump(model, '/app/model/model.pkl')
tracker.set_tags(tags=[MetricTag(name='Validation Method Used', value='K-Fold'), MetricTag(name='Metrics', value='R2')])
print('Finished Training')
