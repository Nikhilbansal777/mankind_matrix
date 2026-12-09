import React, { useEffect, useMemo, useState, memo } from 'react';
import ProductCard from './ProductCard';
import Pagination from '../../../components/Pagination/Pagination';
import useProducts from '../../../hooks/useProducts';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import './ProductGrid.css';
import { useSelector } from 'react-redux';
import { selectCompareItems } from '../../../redux/slices/compareSlice';
import { selectUser, selectCurrentUser } from '../../../redux/slices/userSlice';
import productService from '../../../api2/services/productService';


const ProductGrid = memo(({ 
  searchQuery, 
  category,
  currentPage,
  productsPerPage,
  onPageChange,
  sortOption,
}) => {
  const {
    products,
    loading,
    error,
    pagination,
    getProducts,
    getProductsByCategory
  } = useProducts();
  const compareItems = useSelector(selectCompareItems);
  const signedInUser = useSelector(selectUser);
  const currentUser = useSelector(selectCurrentUser);
  const user = currentUser || signedInUser;
  const corporateAccountId = user?.role === 'CORPORATE'
    ? user.corporateAccountId
    : null;

  const [corporatePrices, setCorporatePrices] = useState({});

  useEffect(() => {
    let active = true;
    setCorporatePrices({});

    if (corporateAccountId == null) {
      return () => { active = false; };
    }

    const loadCorporatePrices = async () => {
      try {
        const response = await productService.getCorporatePrices(corporateAccountId);
        const entries = Array.isArray(response)
          ? response
          : Array.isArray(response?.content)
            ? response.content
            : Array.isArray(response?.data)
              ? response.data
              : [];

        const prices = {};

        entries.forEach(entry => {
          const productId = entry.productId ?? entry.product?.id;
          const cents = Number(entry.priceInCents);

          if (productId != null && Number.isFinite(cents) && cents >= 0) {
            prices[String(productId)] = cents / 100;
          }
        });

        if (active) setCorporatePrices(prices);
      } catch (error) {
        console.warn('Could not load corporate prices:', error);
        if (active) setCorporatePrices({});
      }
    };

    loadCorporatePrices();

    return () => { active = false; };
  }, [corporateAccountId]);
  
  // Fetch products from API
  useEffect(() => {
    const loadProducts = async () => {
      try {
        const pageIndex = currentPage - 1;
        const sortArr = sortOption ? [sortOption] : [];
        if (category) {
          // If category is selected, fetch products by category
          await getProductsByCategory(category, pageIndex, productsPerPage, sortArr);
        } else {
          // If no category selected (null), fetch all products
          await getProducts(pageIndex, productsPerPage, sortArr);
        }
      } catch (err) {
        // Error is handled by the error state
        console.error('Error loading products:', err);
      }
    };
    
    loadProducts();
  }, [currentPage, productsPerPage, category, sortOption, getProducts, getProductsByCategory]);

  // Filter products using useMemo for better performance (only search filtering now)
  const filteredProducts = useMemo(() => {
    if (!Array.isArray(products)) return [];
    
    let result = products;
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(p =>
        (p.name?.toLowerCase() || '').includes(query) ||
        (p.description?.toLowerCase() || '').includes(query) ||
        (p.shortDescription?.toLowerCase() || '').includes(query)
      );
    }
    
    return result;
  }, [products, searchQuery]);

  // Reorder to pin selected compare items at the top
  const orderedProducts = useMemo(() => {
    if (!Array.isArray(filteredProducts)) return [];
    const selectedIds = new Set((compareItems || []).map(i => i.id));
    const arr = filteredProducts.slice();
    arr.sort((a, b) => {
      const aSel = selectedIds.has(a.id) ? 1 : 0;
      const bSel = selectedIds.has(b.id) ? 1 : 0;
      if (aSel !== bSel) return bSel - aSel; // selected first
      return 0;
    });
    return arr;
  }, [filteredProducts, compareItems]);

  // Removed inline compare auto-scroll; modal now handles comparison UI

  // Memoize toast container settings
  const toastContainerProps = useMemo(() => ({
    position: "bottom-center",
    autoClose: 3000,
    hideProgressBar: false,
    newestOnTop: true,
    closeOnClick: true,
    rtl: false,
    pauseOnFocusLoss: true,
    draggable: true,
    pauseOnHover: true,
    theme: "light"
  }), []);

  if (loading.products) {
    return (
      <div className="loading-container">
        <div className="loading-spinner"></div>
        <p>Loading products...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="error-container">
        <h2>Error Loading Products</h2>
        <p>{error}</p>
      </div>
    );
  }

  if (filteredProducts.length === 0) {
    return (
      <div className="product-not-found">
        <h2>No Products Found</h2>
        <p>Try adjusting your search or filter criteria.</p>
      </div>
    );
  }

  return (
    <div className="product-grid-container">
      <ToastContainer {...toastContainerProps} />
      <div className="product-grid">
        {orderedProducts.map(product => (
          <ProductCard 
            key={product.id} 
            product={product}
            corporatePrice={corporatePrices[String(product.id)]}
          />
        ))}
      </div>
      
      {pagination && pagination.totalPages > 1 && (
        <Pagination 
          currentPage={currentPage}
          totalPages={pagination.totalPages}
          onPageChange={onPageChange}
        />
      )}

    </div>
  );
});

ProductGrid.displayName = 'ProductGrid';

export default ProductGrid;