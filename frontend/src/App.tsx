import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { Footer } from './components/layout/Footer';
import { Navbar } from './components/layout/Navbar';
import { ToastContainer } from './components/ui/ToastContainer';
import { AppProvider } from './context/AppContext';
import { ThemeProvider } from './context/ThemeContext';
import { AssistantPage } from './pages/AssistantPage';
import { CartPage } from './pages/CartPage';
import { CataloguePage } from './pages/CataloguePage';
import { CheckoutPage } from './pages/CheckoutPage';
import { ComparePage } from './pages/ComparePage';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { ManagementPage } from './pages/ManagementPage';
import { OrderConfirmationPage } from './pages/OrderConfirmationPage';
import { OrdersPage } from './pages/OrdersPage';
import { PCBuilderPage } from './pages/PCBuilderPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { ProfilePage } from './pages/ProfilePage';
import { RegisterPage } from './pages/RegisterPage';
import { SavedBuildsPage } from './pages/SavedBuildsPage';
import { WishlistPage } from './pages/WishlistPage';

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <AppProvider>
          <BrowserRouter>
            <div className="flex min-h-screen flex-col">
              <Navbar />
              <main className="flex-1">
                <Routes>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/store" element={<CataloguePage />} />
                  <Route path="/product/:id" element={<ProductDetailPage />} />
                  <Route path="/builder" element={<PCBuilderPage />} />
                  <Route path="/builder/saved" element={<SavedBuildsPage />} />
                  <Route path="/assistant" element={<AssistantPage />} />
                  <Route path="/compare" element={<ComparePage />} />
                  <Route path="/cart" element={<CartPage />} />
                  <Route path="/checkout" element={<CheckoutPage />} />
                  <Route path="/order/:orderNumber" element={<OrderConfirmationPage />} />
                  <Route path="/account/profile" element={<ProfilePage />} />
                  <Route path="/account/orders" element={<OrdersPage />} />
                  <Route path="/account/wishlist" element={<WishlistPage />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<RegisterPage />} />
                  <Route path="/management" element={<ManagementPage />} />
                </Routes>
              </main>
              <Footer />
              <ToastContainer />
            </div>
          </BrowserRouter>
        </AppProvider>
      </ThemeProvider>
    </MotionConfig>
  );
}

export default App;
