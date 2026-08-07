import pathlib
import sys

# Put agents/ on the path so `shared` resolves when run as `python -m strategy`
# from inside the agent's own directory.
_agents = pathlib.Path(__file__).resolve().parents[2]
if str(_agents) not in sys.path:
    sys.path.insert(0, str(_agents))
