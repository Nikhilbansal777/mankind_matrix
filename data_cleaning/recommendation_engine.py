
import pandas as pd
from sqlalchemy import text
from db_connection import get_engine


def get_product_scores():
    engine = get_engine()

    query = text("""
        SELECT
            p.id AS product_id,
            p.name,
            p.category_id,

            COALESCE(e.views, 0) AS views,
            COALESCE(e.clicks, 0) AS clicks,
            COALESCE(o.purchased_units, 0) AS purchased_units

        FROM products p

        LEFT JOIN (
            SELECT
                product_id,
                SUM(CASE
                    WHEN event_type = 'view'
                    THEN 1 ELSE 0 END) AS views,
                SUM(CASE
                    WHEN event_type = 'click'
                    THEN 1 ELSE 0 END) AS clicks
            FROM user_events
            GROUP BY product_id
        ) e ON e.product_id = p.id

        LEFT JOIN (
            SELECT
                oi.product_id,
                SUM(oi.quantity) AS purchased_units
            FROM order_items oi
            JOIN orders ord
                ON oi.order_id = ord.id
            WHERE ord.status = 'CONFIRMED'
              AND ord.payment_status = 'PAID'
            GROUP BY oi.product_id
        ) o ON o.product_id = p.id

        WHERE p.is_active = 1
    """)

    with engine.connect() as connection:
        df = pd.read_sql(query, connection)

    df["popularity_score"] = (
        df["views"]
        + 2 * df["clicks"]
        + 5 * df["purchased_units"]
    )

    return df.sort_values(
        ["popularity_score", "product_id"],
        ascending=[False, True]
    )


def recommend_products(product_id=None, limit=5):
    df = get_product_scores()

    if product_id is None:
        return df.head(limit)

    current_product = df[
        df["product_id"] == product_id
    ]

    if current_product.empty:
        return df.head(limit)

    category_id = current_product.iloc[0]["category_id"]

    recommendations = df[
        (df["category_id"] == category_id)
        & (df["product_id"] != product_id)
    ]

    other_products = df[
        (df["category_id"] != category_id)
        & (df["product_id"] != product_id)
    ]

    result = pd.concat(
        [recommendations, other_products]
    )

    return result.head(limit)


if __name__ == "__main__":

    print("\n===== TOP POPULAR PRODUCTS =====")
    print(
        get_product_scores()[
            ["product_id", "name", "popularity_score"]
        ].head(10).to_string(index=False)
    )

    print("\n===== RECOMMENDATIONS FOR PRODUCT 1 =====")
    print(
        recommend_products(product_id=1, limit=5)[
            ["product_id", "name", "popularity_score"]
        ].to_string(index=False)
    )

    print("\n===== COLD START RECOMMENDATIONS =====")
    print(
        recommend_products(limit=5)[
            ["product_id", "name", "popularity_score"]
        ].to_string(index=False)
    )
