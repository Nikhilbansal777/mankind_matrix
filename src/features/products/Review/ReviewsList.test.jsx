import React from 'react';
import {
  render,
  screen,
  fireEvent
} from '@testing-library/react';
import '@testing-library/jest-dom';
import { useSelector } from 'react-redux';
import { useReviews } from '../../../hooks/useReviews';
import useProducts from '../../../hooks/useProducts';
import {
  selectUser,
  selectIsAuthenticated
} from '../../../redux/slices/userSlice';
import ReviewsList from './ReviewsList';

jest.mock('react-router-dom', () => ({
  Link: ({ to, children }) =>
    require('react').createElement(
      'a',
      { href: to },
      children
    )
}), { virtual: true });

jest.mock('react-redux', () => ({
  useSelector: jest.fn()
}));

jest.mock('../../../hooks/useReviews', () => ({
  useReviews: jest.fn()
}));

jest.mock('../../../hooks/useProducts', () => ({
  __esModule: true,
  default: jest.fn()
}));

jest.mock('../../../redux/slices/userSlice', () => ({
  selectUser: jest.fn(),
  selectIsAuthenticated: jest.fn()
}));

describe('ReviewsList - Task #188', () => {
  let mockReviews;
  let authenticated;

  const renderList = () => render(
      <ReviewsList
        productId={101}
        averageRating={4.5}
        totalReviews={2}
        ratingSummary={{ 5: 1, 4: 1 }}
      />
  );

  beforeEach(() => {
    jest.clearAllMocks();

    authenticated = false;

    mockReviews = {
      reviews: [],
      loading: false,
      error: null,
      pagination: {
        currentPage: 0,
        totalPages: 1,
        totalItems: 0,
        itemsPerPage: 5
      },
      getReviews: jest.fn().mockResolvedValue({}),
      resetReviews: jest.fn(),
      createReview: jest.fn().mockResolvedValue({}),
      updateReview: jest.fn().mockResolvedValue({}),
      deleteReview: jest.fn().mockResolvedValue({}),
      createLoading: false,
      updateLoading: false,
      deleteLoading: false
    };

    useReviews.mockReturnValue(mockReviews);

    useProducts.mockReturnValue({
      getProduct: jest.fn().mockResolvedValue({})
    });

    useSelector.mockImplementation(selector => {
      if (selector === selectUser) {
        return authenticated ? { id: 1 } : null;
      }

      if (selector === selectIsAuthenticated) {
        return authenticated;
      }

      return undefined;
    });
  });

  test('fetches reviews for the selected product', () => {
    renderList();

    expect(mockReviews.getReviews).toHaveBeenCalledWith(
      101,
      0,
      5,
      ['createdAt,desc']
    );
  });

  test('displays the empty review state', () => {
    renderList();

    expect(
      screen.getByText('No reviews yet')
    ).toBeInTheDocument();
  });

  test('displays customer review information', () => {
    mockReviews.reviews = [{
      id: 1,
      userId: 2,
      username: 'Test Customer',
      rating: 5,
      comment: 'Excellent quality',
      createdAt: '2026-12-20T10:00:00'
    }];

    mockReviews.pagination.totalItems = 1;

    renderList();

    expect(
      screen.getByText('Test Customer')
    ).toBeInTheDocument();

    expect(
      screen.getByText('Excellent quality')
    ).toBeInTheDocument();
  });

  test('displays loading state', () => {
    mockReviews.loading = true;

    renderList();

    expect(
      screen.getByText(/loading/i)
    ).toBeInTheDocument();
  });

  test('displays error and retry functionality', () => {
    mockReviews.error = 'Unable to load reviews';

    renderList();

    expect(
      screen.getByText('Unable to load reviews')
    ).toBeInTheDocument();

    mockReviews.getReviews.mockClear();

    fireEvent.click(
      screen.getByRole('button', { name: 'Retry' })
    );

    expect(mockReviews.getReviews).toHaveBeenCalledWith(
      101,
      0,
      5,
      ['createdAt,desc']
    );
  });

  test('fetches reviews using selected sorting option', () => {
    renderList();

    fireEvent.change(
      screen.getByRole('combobox'),
      { target: { value: 'rating,desc' } }
    );

    expect(mockReviews.getReviews).toHaveBeenLastCalledWith(
      101,
      0,
      5,
      ['rating,desc']
    );
  });

  test('displays login link for unauthenticated users', () => {
    renderList();

    expect(
      screen.getByRole('link', { name: /log in/i })
    ).toHaveAttribute('href', '/login');

    expect(
      screen.queryByRole('button', { name: 'Submit Review' })
    ).not.toBeInTheDocument();
  });

  test('displays review form for authenticated users', () => {
    authenticated = true;

    renderList();

    expect(
      screen.getByText('Write a Review')
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', { name: 'Submit Review' })
    ).toBeInTheDocument();
  });
});
