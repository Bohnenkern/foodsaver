import React from 'react';
import { useAppContext } from '../context/AppContext';
import ProductList from '../components/ProductList';
import '../styles/DashboardPage.css';

const GroceriesPage: React.FC = () => {
  const {
    products, isLoading,
    removeProduct, handleConsume, handleWaste, handleConsumePartial, handleEdit,
  } = useAppContext();

  return (
    <div className="dashboard">
      <section className="dashboard__list-section">
        <ProductList
          products={products}
          isLoading={isLoading}
          onDelete={removeProduct}
          onConsume={handleConsume}
          onWaste={handleWaste}
          onConsumePartial={handleConsumePartial}
          onEdit={handleEdit}
        />
      </section>
    </div>
  );
};

export default GroceriesPage;
