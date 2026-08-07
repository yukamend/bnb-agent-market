"""HealthGuard — watches a lending position and repays before liquidation.

    python -m strategy --subject 0x... --network bsc-mainnet --describe

Same CLI as the other three agents.
"""

from shared.harness import main

from .agent import HealthGuard

if __name__ == "__main__":
    main(HealthGuard(), subject_help="wallet with a Venus lending position")
