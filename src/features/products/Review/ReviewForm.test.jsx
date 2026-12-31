import React from 'react';
import {
  render,
  screen,
  fireEvent,
  waitFor,
  act
} from '@testing-library/react';
import '@testing-library/jest-dom';
import ReviewForm from './ReviewForm';

describe('ReviewForm - Task #188', () => {
  const fillReview = (comment = 'Excellent product!') => {
    fireEvent.click(
      screen.getByRole('radio', { name: '5 star' })
    );

    fireEvent.change(
      screen.getByLabelText(/your review/i),
      { target: { value: comment } }
    );
  };

  test('renders the review form', () => {
    render(<ReviewForm onSubmit={jest.fn()} />);

    expect(screen.getByText('Write a Review')).toBeInTheDocument();
    expect(screen.getAllByRole('radio')).toHaveLength(5);
    expect(screen.getByLabelText(/your review/i)).toBeInTheDocument();
  });

  test('disables submission when form is empty', () => {
    render(<ReviewForm onSubmit={jest.fn()} />);

    expect(
      screen.getByRole('button', { name: 'Submit Review' })
    ).toBeDisabled();
  });

  test('prevents submission without a rating', () => {
    render(<ReviewForm onSubmit={jest.fn()} />);

    fireEvent.change(
      screen.getByLabelText(/your review/i),
      { target: { value: 'Good product' } }
    );

    expect(
      screen.getByRole('button', { name: 'Submit Review' })
    ).toBeDisabled();
  });

  test('rejects whitespace-only comments', () => {
    render(<ReviewForm onSubmit={jest.fn()} />);

    fillReview('   ');

    expect(
      screen.getByRole('button', { name: 'Submit Review' })
    ).toBeDisabled();
  });

  test('submits a valid review with trimmed comment', async () => {
    const onSubmit = jest.fn().mockResolvedValue({});

    render(<ReviewForm onSubmit={onSubmit} />);

    fillReview('  Excellent product!  ');

    fireEvent.click(
      screen.getByRole('button', { name: 'Submit Review' })
    );

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        rating: 5,
        comment: 'Excellent product!'
      });
    });
  });

  test('clears the form after successful submission', async () => {
    const onSubmit = jest.fn().mockResolvedValue({});

    render(<ReviewForm onSubmit={onSubmit} />);

    fillReview();

    fireEvent.click(
      screen.getByRole('button', { name: 'Submit Review' })
    );

    await waitFor(() => {
      expect(screen.getByLabelText(/your review/i)).toHaveValue('');
      expect(screen.getByText('Select a star rating')).toBeInTheDocument();
    });
  });

  test('retains input and displays error when submission fails', async () => {
    const onSubmit = jest.fn().mockRejectedValue(
      new Error('Review submission failed')
    );

    render(<ReviewForm onSubmit={onSubmit} />);

    fillReview();

    fireEvent.click(
      screen.getByRole('button', { name: 'Submit Review' })
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Review submission failed'
    );

    expect(screen.getByLabelText(/your review/i)).toHaveValue(
      'Excellent product!'
    );

    expect(screen.getByText('5 out of 5 stars')).toBeInTheDocument();
  });

  test('prevents duplicate submissions while pending', async () => {
    let resolveSubmission;

    const onSubmit = jest.fn(() => new Promise(resolve => {
      resolveSubmission = resolve;
    }));

    render(<ReviewForm onSubmit={onSubmit} />);

    fillReview();

    const button = screen.getByRole('button', {
      name: 'Submit Review'
    });

    fireEvent.click(button);
    fireEvent.click(button);

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(button).toBeDisabled();

    await act(async () => {
      resolveSubmission({});
    });
  });

  test('enforces the 1000 character limit', () => {
    render(<ReviewForm onSubmit={jest.fn()} />);

    const textarea = screen.getByLabelText(/your review/i);

    expect(textarea).toHaveAttribute('maxlength', '1000');

    fillReview('a'.repeat(1000));

    expect(screen.getByText('1000 / 1000 characters')).toBeInTheDocument();

    expect(
      screen.getByRole('button', { name: 'Submit Review' })
    ).toBeEnabled();

    fillReview('a'.repeat(1001));

    expect(
      screen.getByRole('button', { name: 'Submit Review' })
    ).toBeDisabled();
  });

  test('displays existing review in edit mode', () => {
    render(
      <ReviewForm
        mode="edit"
        initialRating={4}
        initialComment="Existing review"
        onSubmit={jest.fn()}
      />
    );

    expect(screen.getByText('Edit Your Review')).toBeInTheDocument();

    expect(screen.getByLabelText(/your review/i)).toHaveValue(
      'Existing review'
    );

    expect(screen.getByText('4 out of 5 stars')).toBeInTheDocument();

    expect(
      screen.getByRole('button', { name: 'Update Review' })
    ).toBeEnabled();
  });

  test('calls cancel handler in edit mode', () => {
    const onCancel = jest.fn();

    render(
      <ReviewForm
        mode="edit"
        onSubmit={jest.fn()}
        onCancel={onCancel}
      />
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Cancel' })
    );

    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
