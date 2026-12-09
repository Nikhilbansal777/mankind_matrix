import React, { useCallback, memo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useCart } from '../../../hooks/useCart';
import { toast } from 'react-toastify';
import { formatCurrency } from '../../../utils/formatCurrency';
import './ProductCard.css';
import StarRating from '../Review/StarRating';
import { FaSpinner } from 'react-icons/fa';
import { useDispatch, useSelector } from 'react-redux';
import { toggleCompare, selectCompareItems } from '../../../redux/slices/compareSlice';

const ProductCard = memo(({ product, corporatePrice }) => {
  const { addToCart } = useCart();
  const [isAddingToCart, setIsAddingToCart] = useState(false);
  const dispatch = useDispatch();
  const compareItems = useSelector(selectCompareItems);
  const isInCompare = !!compareItems.find((p) => p.id === product?.id);

  const handleToggleCompare = useCallback(() => {
    dispatch(toggleCompare(product));
  }, [dispatch, product]);

  // Safely get category name
  const getCategoryName = useCallback(() => {
    if (!product?.category) return 'Uncategorized';
    if (typeof product.category === 'string') return product.category;
    if (typeof product.category === 'object' && product.category !== null) {
      return product.category.name || 'Uncategorized';
    }
    return 'Uncategorized';
  }, [product?.category]);

  // Get inventory status
  const getInventoryStatus = useCallback(() => {
    if (!product?.inventoryStatus) return null;
    return {
      isAvailable: product.inventoryStatus.status === 'IN_STOCK',
      quantity: product.inventoryStatus.availableQuantity,
      status: product.inventoryStatus.status,
      price: product.inventoryStatus.price
    };
  }, [product?.inventoryStatus]);

  const handleAddToCart = useCallback(async () => {
    if (isAddingToCart) return;

    const inventoryStatus = getInventoryStatus();
    if (!inventoryStatus?.isAvailable) {
      toast.error('Product is not available for purchase', {
        position: 'bottom-center'
      });
      return;
    }

    const price = Number.isFinite(corporatePrice) ? corporatePrice : inventoryStatus.price;
    if (price == null || isNaN(price)) {
      toast.error('Product price is not available', {
        position: 'bottom-center'
      });
      return;
    }

    setIsAddingToCart(true);
    try {
      await addToCart({
        productId: product.id,
        price: price,
        quantity: 1
      });
      toast.success(`${product.name} added to cart!`, {
        position: 'bottom-center'
      });
    } catch (error) {
      toast.error(error.message || 'Failed to add item to cart', {
        position: 'bottom-center'
      });
    } finally {
      setIsAddingToCart(false);
    }
  }, [product, addToCart, getInventoryStatus, isAddingToCart, corporatePrice]);

  if (!product) {
    return null;
  }

  const categoryName = getCategoryName();
  const productName = product.name || 'Unnamed Product';
  const productDescription = product.description || 'No description available';
  const productImage = product.images?.[0];
  const inventoryStatus = getInventoryStatus();
  const isAvailable = inventoryStatus?.isAvailable;
  const price = Number.isFinite(corporatePrice) ? corporatePrice : inventoryStatus?.price;
  const formattedPrice = price != null && !isNaN(price) ? formatCurrency(price) : 'Price not available';

  return (
    <div className="product-card">
      <Link to={`/product/${product.id}`} className="product-link">
        {productImage && (
          <div className="product-image-container">
            <img 
              src={productImage} 
              alt={productName} 
              loading="lazy"
              className="product-image"
            />
            {!isAvailable && (
              <div className="out-of-stock-badge">Out of Stock</div>
            )}
          </div>
        )}
        <div className="product-info">
          <h3 className="product-name">{productName}</h3>
          <p className="product-description">{productDescription}</p>
          <div className="product-details">
            <span className="product-category">{categoryName}</span>
            <span className={`product-price ${!price ? 'price-not-available' : ''}`}>{formattedPrice}</span>
          </div>
          <div className="rating-stock-container">
            <StarRating rating={product.averageRating ?? 0} />
            {isAvailable && inventoryStatus.quantity > 0 && (
              <div className="stock-info">
                {inventoryStatus.quantity} units available
              </div>
            )}
          </div>
        </div>
      </Link>
      <div className="card-actions-row">
        <button 
          className={`compare-btn ${isInCompare ? 'active' : ''}`}
          onClick={handleToggleCompare}
        >
          {isInCompare ? 'Remove' : 'Compare'}
        </button>
      </div>
      <button 
        className={`add-to-cart-btn ${!isAvailable || !price || isAddingToCart ? 'disabled' : ''}`}
        onClick={handleAddToCart}
        disabled={!isAvailable || !price || isAddingToCart}
      >
        {isAddingToCart ? (
          <>
            <FaSpinner size={14} />
            Adding...
          </>
        ) : !price ? (
          'Price Not Available'
        ) : isAvailable ? (
          'Add to Cart'
        ) : (
          'Out of Stock'
        )}
      </button>
    </div>
  );
});

ProductCard.displayName = 'ProductCard';

export default ProductCard;