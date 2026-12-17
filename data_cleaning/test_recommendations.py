
from recommendation_engine import (
    get_product_scores,
    recommend_products
)


def run_tests():

    print("\nTEST 1: Popular products")
    popular = get_product_scores()
    assert not popular.empty
    assert popular["popularity_score"].is_monotonic_decreasing
    print("PASS: Popularity ranking works")

    print("\nTEST 2: Same-category recommendations")
    recommendations = recommend_products(
        product_id=1,
        limit=5
    )

    assert not recommendations.empty
    assert 1 not in recommendations["product_id"].values
    assert len(recommendations) <= 5
    print("PASS: Recommendations generated")

    print("\nTEST 3: Cold-start recommendations")
    cold_start = recommend_products(limit=5)

    assert not cold_start.empty
    assert len(cold_start) <= 5
    print("PASS: Cold-start recommendations work")

    print("\nTEST 4: Unknown product")
    unknown = recommend_products(
        product_id=999999,
        limit=5
    )

    assert len(unknown) <= 5
    print("PASS: Unknown product handled")

    print("\nTEST 5: No duplicate recommendations")
    assert recommendations["product_id"].is_unique
    print("PASS: No duplicate products")

    print("\nALL TESTS PASSED!")


if __name__ == "__main__":
    run_tests()
