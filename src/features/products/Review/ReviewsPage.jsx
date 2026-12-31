import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import useProducts from '../../../hooks/useProducts';
import withLayout from '../../../layouts/HOC/withLayout';
import ReviewsList from './ReviewsList';
import styles from './ReviewsPage.module.css';

const ReviewsPage = () => {
  const { id } = useParams();
  const {
    currentProduct: product,
    getProduct,
    clearProduct
  } = useProducts();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;

    setLoading(true);
    setError(null);
    clearProduct();

    getProduct(id)
      .catch(err => {
        if (active) {
          setError(
            typeof err === 'string'
              ? err
              : err?.message || 'Unable to load product.'
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      clearProduct();
    };
  }, [id, getProduct, clearProduct]);

  return (
    <main className={styles.page}>
      <nav className={styles.breadcrumb} aria-label="Breadcrumb">
        <Link to="/products">Products</Link>
        <span>/</span>
        <Link to={`/product/${id}`}>Product Details</Link>
        <span>/</span>
        <span>Reviews</span>
      </nav>

      <header className={styles.header}>
        <h1>Customer Reviews</h1>
        <p>Read customer feedback and share your experience.</p>
      </header>

      {loading ? (
        <p role="status">Loading product reviews...</p>
      ) : error ? (
        <p role="alert" className={styles.error}>{error}</p>
      ) : product && String(product.id) === String(id) ? (
        <>
          <h2 className={styles.productName}>
            {product.name || product.productName || 'Product'}
          </h2>

          <ReviewsList
            productId={product.id}
            averageRating={product.averageRating}
            totalReviews={product.totalReviews}
            ratingSummary={product.ratingSummary}
          />
        </>
      ) : (
        <p role="alert">Product not found.</p>
      )}

      <Link className={styles.backLink} to={`/product/${id}`}>
        Back to Product
      </Link>
    </main>
  );
};

export default withLayout(ReviewsPage);
