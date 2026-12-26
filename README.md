![CoreCraftr — pc builder](project-banner.svg)

**Will that graphics card fit?** CoreCraftr checks a PC build against the hardware catalogue as you choose parts. The assistant can suggest alternatives, while the compatibility engine makes the fit checks.

[Open the live store](https://corecraftr-frontend.vercel.app/) · [Run locally](#run-locally) · [Technical guide](GUIDE.md)

## Try a build

Choose a case and a graphics card in the PC builder. Here’s how to interpret the result using example measurements.

| Card length | Case clearance | What you learn |
| --- | --- | --- |
| 305 mm | 320 mm | The card fits with 15 mm to spare. |
| 335 mm | 320 mm | The card is 15 mm too long. Try a shorter card or a larger case. |
| Unknown | 320 mm | Check the manufacturer’s specifications before ordering. |

Clearance is just one check. The engine also compares CPU sockets, memory, storage and power requirements. The management portal tracks stock movements and price changes.

## Inside the builder

- [Compatibility engine](pc_builder/services/compatibility.py) separates conflicts, warnings and missing specifications.
- [Catalogue search](ai_engine/services/retrieval.py) ranks products using search terms and similarity scores.
- [Assistant tools](docs/ARCHITECTURE_AND_TOOLS.md) define what the assistant can read. [Benchmark results](ai_engine/eval/reports/latest_benchmark_report.json) document the evaluation.

## Run locally

Use Python 3.12 and a current Node.js LTS release. From a fresh clone in PowerShell, start the Django server with a local SQLite catalogue.

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
$env:DB_ENGINE = 'sqlite'
python manage.py migrate
python manage.py init_categories
python manage.py seed_hardware_catalog
python manage.py runserver
```

In a second terminal at the repository root, start the React app.

```powershell
npm.cmd --prefix frontend ci
npm.cmd --prefix frontend run dev
```

Open [the local builder](http://localhost:5173/builder). For demo users and optional model configuration, see the [setup guide](GUIDE.md#quick-start-windows--powershell).

**Tests** · Run `python -m pytest ai_engine/ pc_builder/ -v` in the activated environment.
