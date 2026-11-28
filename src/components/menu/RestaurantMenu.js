"use client";
import { useState, useEffect } from 'react';
import { Utensils } from 'lucide-react';
import Header from '@/components/Header';
import DishCard from '@/components/DishCard';
import DishCustomizer from '@/components/DishCustomizer';
import CartSidebar from '@/components/CartSidebar';

export default function RestaurantMenu({ slug }) {
  const [restaurant, setRestaurant] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [tableNumber, setTableNumber] = useState(null);
  const [initialView, setInitialView] = useState('photo');
  const [dishes, setDishes] = useState([]);
  const [collections, setCollections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cart, setCart] = useState([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [selectedDish, setSelectedDish] = useState(null);
  const [selectedCollection, setSelectedCollection] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    // Table detected from the QR code (?table=5), remembered per restaurant for this visit
    const key = `table:${slug}`;
    const tableNum = new URLSearchParams(window.location.search).get('table');
    try {
      if (tableNum) sessionStorage.setItem(key, tableNum);
      setTableNumber(tableNum || sessionStorage.getItem(key));
    } catch {
      setTableNumber(tableNum);
    }

    async function fetchData() {
      try {
        const res = await fetch(`/api/public/restaurants/${encodeURIComponent(slug)}`);
        const json = await res.json();
        if (!json.success) {
          setNotFound(true);
          return;
        }
        setRestaurant(json.data.restaurant);
        setDishes(json.data.dishes);
        setCollections(json.data.collections);
        document.title = `${json.data.restaurant.name} · Menu`;
      } catch (err) {
        console.error("Failed to fetch data", err);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [slug]);

  const handleAddToCart = (customizedDish) => {
    setCart(prev => [...prev, customizedDish]);
    setIsCartOpen(true);
  };

  const filteredDishes = dishes.filter(d => {
    const matchesCollection = selectedCollection ? d.collection?._id === selectedCollection._id : true;
    const matchesSearch = searchQuery
      ? d.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.collection?.name?.toLowerCase().includes(searchQuery.toLowerCase())
      : true;
    return matchesCollection && matchesSearch;
  });

  const dishes3d = dishes.filter(d => d.model3d?.status === 'ready' && d.isActive !== false).length;
  const currency = restaurant?.currency || 'DH';

  if (notFound) {
    return (
      <main style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2rem', textAlign: 'center' }}>
        <div>
          <h1 style={{ fontSize: '2rem', marginBottom: '1rem' }}>Menu introuvable</h1>
          <p style={{ color: 'var(--glovo-gray)', marginBottom: '2rem' }}>Ce restaurant n’existe pas ou n’est pas encore en ligne.</p>
          <a href="/scan" className="btn-primary" style={{ display: 'inline-flex' }}>Scanner un autre QR code</a>
        </div>
      </main>
    );
  }

  return (
    <main style={{ backgroundColor: '#fdfdfd' }}>
      <Header
        restaurant={restaurant}
        tableNumber={tableNumber}
        cartCount={cart.length}
        onCartClick={() => setIsCartOpen(true)}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        dishes={dishes}
        collections={collections}
        onSelectDish={(dish) => {
          setInitialView('photo');
          setSelectedDish(dish);
          setSearchQuery('');
        }}
        onSelectCollection={(coll) => {
          setSelectedCollection(coll);
          setSearchQuery('');
        }}
      />

      <section className="menu-cover" style={{ backgroundImage: `linear-gradient(90deg, rgba(14,42,29,.94), rgba(14,42,29,.45)), url("${restaurant?.coverImage || '/images/table-potagere.webp'}")` }}>
        <div className="container">
          <h1>{restaurant?.name}</h1>
          <p>{restaurant?.description || restaurant?.cuisine}</p>
          <div className="menu-details">
            {tableNumber && <span>Table {tableNumber}</span>}
            {dishes3d > 0 && <span>{dishes3d} plat{dishes3d > 1 ? 's' : ''} en 3D</span>}
          </div>
        </div>
      </section>
      <div className="container menu-body">
        {loading ? (
          <div style={{ textAlign: 'center', padding: '3rem 1rem', fontSize: '1.2rem', background: 'white', borderRadius: '3rem', boxShadow: '0 20px 40px rgba(0,0,0,0.05)' }}>
            Chargement de votre expérience gastronomique...
          </div>
        ) : (
          <>
            {collections.length > 0 && (
              <nav aria-label="Collections du menu" className="menu-collections">
                <h2>Collections</h2>
                <div className="collection-strip">
                  <button type="button" aria-pressed={!selectedCollection} onClick={() => setSelectedCollection(null)}>
                    <span className="collection-art"><Utensils aria-hidden="true" /></span>
                    Tout le menu
                  </button>
                  {collections.map(c => (
                    <button key={c._id} type="button" aria-pressed={selectedCollection?._id === c._id} onClick={() => setSelectedCollection(c)}>
                      <span className="collection-art">{c.image ? <img src={c.image} alt="" /> : <Utensils aria-hidden="true" />}</span>
                      {c.name}{c.isActive === false && <small>Indisponible</small>}
                    </button>
                  ))}
                </div>
              </nav>
            )}
            <h2 className="menu-result" aria-live="polite">{selectedCollection?.name || 'Tous les plats'} <small>({filteredDishes.length})</small></h2>
            <div className="dish-grid">
              {filteredDishes.map(dish => (
                <DishCard
                  key={dish._id}
                  dish={dish}
                  currency={currency}
                  onAdd={() => { setInitialView('photo'); setSelectedDish(dish); }}
                  onView3D={() => { setInitialView('3d'); setSelectedDish(dish); }}
                />
              ))}
            </div>

            {filteredDishes.length === 0 && !loading && (
              <div style={{ textAlign: 'center', padding: '3rem 1rem', background: 'white', borderRadius: '2rem', boxShadow: '0 10px 30px rgba(0,0,0,0.05)' }}>
                <p style={{ fontSize: '1.2rem', color: '#666' }}>Aucun plat disponible pour cette sélection.</p>
              </div>
            )}
          </>
        )}
      </div>

      {selectedDish && (
        <DishCustomizer
          key={selectedDish._id}
          dish={selectedDish}
          currency={currency}
          initialView={initialView}
          onClose={() => setSelectedDish(null)}
          onAddToCart={handleAddToCart}
        />
      )}

      <CartSidebar
        restaurant={restaurant}
        tableNumber={tableNumber}
        cart={cart}
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        onUpdateCart={(newCart) => setCart(newCart)}
      />
    </main>
  );
}
