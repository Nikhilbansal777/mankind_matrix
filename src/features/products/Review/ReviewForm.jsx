import React, { useState, useRef, useId } from 'react';
import StarRating from './StarRating';
import styles from './ReviewsList.module.css';

const MAX_COMMENT_LENGTH = 1000;

const ReviewForm = ({
  mode = 'create',
  initialRating = 0,
  initialComment = '',
  onSubmit,
  loading = false,
  error = null,
  onCancel
}) => {
  const [rating, setRating] = useState(initialRating);
  const [comment, setComment] = useState(initialComment || '');
  const [submitError, setSubmitError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const submittingRef = useRef(false);
  const commentId = useId();

  const busy = loading || submitting;

  const isValid =
    Number.isInteger(rating) &&
    rating >= 1 &&
    rating <= 5 &&
    comment.trim().length > 0 &&
    comment.length <= MAX_COMMENT_LENGTH;

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (busy || submittingRef.current) return;

    if (!isValid) {
      setSubmitError('Please select a rating and enter a valid comment.');
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    setSubmitError(null);

    try {
      await onSubmit({
        rating,
        comment: comment.trim()
      });

      if (mode === 'create') {
        setRating(0);
        setComment('');
      }
    } catch (err) {
      setSubmitError(
        typeof err === 'string'
          ? err
          : err?.message || 'Unable to submit review. Please try again.'
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <form
      className={styles.reviewForm}
      onSubmit={handleSubmit}
      aria-busy={busy}
    >
      <h3>
        {mode === 'edit' ? 'Edit Your Review' : 'Write a Review'}
      </h3>

      <div className={styles.formGroup}>
        <label>Rating (required)</label>

        <StarRating
          editable={!busy}
          value={rating}
          onChange={setRating}
        />

        <small>
          {rating ? `${rating} out of 5 stars` : 'Select a star rating'}
        </small>
      </div>

      <div className={styles.formGroup}>
        <label htmlFor={commentId}>Your Review (required)</label>

        <textarea
          id={commentId}
          value={comment}
          onChange={e => setComment(e.target.value)}
          rows={5}
          className={styles.textarea}
          maxLength={MAX_COMMENT_LENGTH}
          placeholder="Share your experience with this product..."
          aria-describedby={`${commentId}-count`}
          disabled={busy}
          required
        />

        <small id={`${commentId}-count`}>
          {comment.length} / {MAX_COMMENT_LENGTH} characters
        </small>
      </div>

      {(submitError || error) && (
        <div className={styles.formError} role="alert">
          {submitError || error}
        </div>
      )}

      <div className={styles.formActions}>
        {mode === 'edit' && (
          <button
            type="button"
            className={styles.cancelBtn}
            onClick={onCancel}
            disabled={busy}
          >
            Cancel
          </button>
        )}

        <button
          type="submit"
          className={styles.submitBtn}
          disabled={busy || !isValid}
        >
          {busy
            ? mode === 'edit' ? 'Updating...' : 'Submitting...'
            : mode === 'edit' ? 'Update Review' : 'Submit Review'}
        </button>
      </div>
    </form>
  );
};

export default ReviewForm;
