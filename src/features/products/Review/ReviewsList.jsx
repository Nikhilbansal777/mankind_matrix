import React, { useEffect, useState, useCallback } from 'react';
import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { useReviews } from '../../../hooks/useReviews';
import useProducts from '../../../hooks/useProducts';
import StarRating from './StarRating';
import ReviewForm from './ReviewForm';
import ReviewItem from './ReviewItem';
import Pagination from '../../../components/Pagination/Pagination';
import styles from './ReviewsList.module.css';
import { selectUser, selectIsAuthenticated } from '../../../redux/slices/userSlice';

const SORT_OPTIONS = [
  { value: 'createdAt,desc', label: 'Newest' },
  { value: 'createdAt,asc', label: 'Oldest' },
  { value: 'rating,desc', label: 'Highest Rated' },
  { value: 'rating,asc', label: 'Lowest Rated' },
];

const ReviewsList = ({ productId, averageRating, totalReviews, ratingSummary }) => {
  const [page, setPage] = useState(1);
  const [actionError, setActionError] = useState(null);
  const [sort, setSort] = useState([SORT_OPTIONS[0].value]);
  const {
    reviews, loading, error, pagination, getReviews, resetReviews,
    createReview, updateReview, deleteReview,
    createLoading, updateLoading, deleteLoading
  } = useReviews();
  const { getProduct } = useProducts();
  const user = useSelector(selectUser);
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const currentUserId = user?.id;

  // Fetch reviews when productId, page, or sort changes
  useEffect(() => {
    if (productId) {
      getReviews(productId, page - 1, 5, sort)
        .catch(() => {});
    }
    return () => {
      resetReviews();
    };
  }, [productId, page, sort, getReviews, resetReviews]);

  const handlePageChange = useCallback((newPage) => {
    setPage(newPage);
  }, []);

  const handleSortChange = useCallback((e) => {
    setSort([e.target.value]);
    setPage(1);
  }, []);

  const refreshRatingSummary = async () => {
    try {
      await getProduct(productId);
    } catch {
      setActionError(
        'Review changes were saved, but rating statistics could not refresh.'
      );
    }
  };

  const refreshReviews = async () => {
    try {
      await getReviews(productId, page - 1, 5, sort);
    } catch {
      setActionError('Review changes were saved, but the list could not refresh. Please retry.');
    }
  };

  const handleCreateReview = async (data) => {
    setActionError(null);
    await createReview({ ...data, productId });
    await refreshRatingSummary();

    if (page !== 1) {
      setPage(1);
    } else {
      await refreshReviews();
    }
  };

  const handleUpdateReview = async (reviewId, data) => {
    setActionError(null);
    await updateReview(reviewId, { ...data, productId });
    await refreshRatingSummary();
    await refreshReviews();
  };

  const handleDeleteReview = async (reviewId) => {
    setActionError(null);

    try {
      await deleteReview(reviewId);
      await refreshRatingSummary();

      if (reviews.length === 1 && page > 1) {
        setPage(previous => previous - 1);
      } else {
        await refreshReviews();
      }
    } catch (err) {
      setActionError(
        typeof err === 'string'
          ? err
          : err?.message || 'Unable to delete review.'
      );
      throw err;
    }
  };

  // Calculate total reviews from pagination or reviews length
  const totalReviewsCount = (pagination && typeof pagination.totalItems === 'number') ? pagination.totalItems : (reviews ? reviews.length : 0);

  // Render summary (average, total, breakdown)
  const renderSummary = () => (
    <div className={styles.summary}>
      <div className={styles.averageRatingSection}>
        <span className={styles.averageRating}>{averageRating?.toFixed(1) ?? '0.0'}</span>
        <StarRating rating={averageRating ?? 0} />
        <span className={styles.totalReviews}>{totalReviewsCount} {totalReviewsCount === 1 ? 'review' : 'reviews'}</span>
      </div>
      {ratingSummary && (
        <div className={styles.ratingBreakdown}>
          {[5,4,3,2,1].map(star => (
            <div key={star} className={styles.ratingRow}>
              <span>{star} star</span>
              <div className={styles.ratingBarContainer}>
                <div
                  className={styles.ratingBar}
                  style={{ width: `${(ratingSummary[star] || 0) / (totalReviewsCount || 1) * 100}%` }}
                />
              </div>
              <span className={styles.ratingCount}>{ratingSummary[star] || 0}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  // Render reviews list
  const renderReviews = () => {
    if (loading) return <div className={styles.loading}>Loading reviews...</div>;
    if (error && (!reviews || reviews.length === 0)) {
      return (
        <div className={styles.error} role="alert">
          <p>{error}</p>
          <button
            type="button"
            className={styles.cancelBtn}
            onClick={() => {
              setActionError(null);
              getReviews(productId, page - 1, 5, sort).catch(() => {});
            }}
          >
            Retry
          </button>
        </div>
      );
    }
    if (!reviews || reviews.length === 0) {
      return (
        <div className={styles.noReviews} role="status">
          <h3>No reviews yet</h3>
          <p>Be the first to share your experience with this product.</p>
        </div>
      );
    }
    return (
      <ul className={styles.reviewsList}>
        {reviews.map(review => (
          <ReviewItem
            key={review.id}
            review={review}
            currentUserId={currentUserId}
            onEdit={handleUpdateReview}
            onDelete={handleDeleteReview}
            updateLoading={updateLoading}
            deleteLoading={deleteLoading}
          />
        ))}
        <Pagination
            currentPage={pagination.currentPage + 1}
            totalPages={pagination.totalPages}
            onPageChange={handlePageChange}
          />
      </ul>
    );
  };

  return (
    <>
      <section className={styles.reviewsSection} id="reviews">
        <div className={styles.revDiv}>
          <div className={styles.controls}>
            <label htmlFor="sortReviews">Sort by:</label>
            <select id="sortReviews" value={sort[0]} onChange={handleSortChange}>
              {SORT_OPTIONS.map(opt => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>
          {actionError && (
              <p className={styles.formError} role="alert">{actionError}</p>
            )}
            {renderReviews()}
        </div>

        <div className={isAuthenticated ? styles.revDiv : styles.middleAlign}>
          <h2 style={{ textAlign: 'center' }}>Customer Reviews</h2>
          {renderSummary()}
          {/* Show review form if logged in */}
          {isAuthenticated ? (
            <ReviewForm
              mode="create"
              onSubmit={handleCreateReview}
              loading={createLoading}
            />
          ) : <p className={styles.hideReviewForm}>
              Please <Link to="/login">log in</Link> to leave a review.
            </p>}
        </div>
      </section>
    </>
  );
};

export default ReviewsList; 