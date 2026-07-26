def calculate_position_size(balance: float, current_price: float, risk_pct: float = 0.01) -> float:
    """
    Calculate the position size based on a fixed percentage of the available balance.

    Args:
        balance (float): The available balance to trade with.
        current_price (float): The current price of the asset.
        risk_pct (float): The percentage of the balance to risk per trade. Default is 0.01 (1%).

    Returns:
        float: The calculated position size in asset amount.
    """
    if current_price <= 0:
        raise ValueError("current_price must be greater than zero.")
        
    return (balance * risk_pct) / current_price
