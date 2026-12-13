import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";

const API_URL = import.meta.env.VITE_API_URL || "";
const PRODUCT_SIZES = ["XS", "S", "M", "L", "XL", "XXL"];
const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

function money(value) {
  return currencyFormatter.format(Number(value) || 0);
}

function productImageUrl(imageUrl) {
  if (typeof imageUrl === "string" && imageUrl.startsWith("/uploads/") && API_URL)
    return `${API_URL.replace(/\/$/, "")}${imageUrl}`;
  return imageUrl;
}

async function readResponse(response) {
  try {
    return await response.json();
  } catch {
    if (!response.ok)
      throw new Error(`The request failed (${response.status}). Please try again.`);
    throw new Error("The server returned an invalid response.");
  }
}

export function Breadcrumbs({ items }) {
  return (
    <nav className="breadcrumbs" aria-label="Breadcrumb">
      <Link to="/">Home</Link>
      {items.map((item, index) => (
        <span key={`${item.label}-${index}`}>
          <span aria-hidden="true">/</span>
          {item.to ? <Link to={item.to}>{item.label}</Link> : <span aria-current="page">{item.label}</span>}
        </span>
      ))}
    </nav>
  );
}

export function ProductListingPage({
  title,
  eyebrow,
  description,
  products,
  loading,
  error,
  category,
  categories,
  onCategoryChange,
  query,
  onQueryChange,
  sort,
  onSortChange,
  onRetry,
  renderProductCard,
  showFilters = true,
}) {
  const sortedProducts = useMemo(() => {
    const result = [...products];
    if (sort === "price-asc") result.sort((a, b) => a.price - b.price);
    if (sort === "price-desc") result.sort((a, b) => b.price - a.price);
    if (sort === "name") result.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === "newest")
      result.sort(
        (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0),
      );
    return result;
  }, [products, sort]);

  return (
    <section className="route-page catalog-page section-wrap">
      <Breadcrumbs items={[{ label: title }]} />
      <header className="route-heading">
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </header>

      <div className="catalog-toolbar">
        {showFilters && (
          <div className="category-filters" aria-label="Filter products by category">
            {categories.map((item) => (
              <button
                key={item.value}
                className={category === item.value ? "filter-chip active" : "filter-chip"}
                onClick={() => onCategoryChange(item.value)}
                type="button"
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
        <label className="search-box route-search">
          <span className="visually-hidden">Search products</span>
          <input
            type="search"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder="Search pieces..."
          />
        </label>
        <label className="sort-control">
          <span>Sort by</span>
          <select value={sort} onChange={(event) => onSortChange(event.target.value)}>
            <option value="newest">Latest</option>
            <option value="price-asc">Price: low to high</option>
            <option value="price-desc">Price: high to low</option>
            <option value="name">Name</option>
          </select>
        </label>
      </div>

      <p className="catalog-count">{sortedProducts.length} PIECES</p>
      {loading ? (
        <div className="state-message" role="status">Loading the collection...</div>
      ) : error ? (
        <div className="state-message error-state" role="alert">
          {error}
          <button className="text-link" type="button" onClick={onRetry}>Try again ↻</button>
        </div>
      ) : sortedProducts.length ? (
        <div className="product-grid route-product-grid">
          {sortedProducts.map(renderProductCard)}
        </div>
      ) : (
        <div className="state-message">
          No pieces match this edit yet. Try another filter or search.
        </div>
      )}
    </section>
  );
}

export function CollectionsPage({ categories }) {
  return (
    <section className="route-page collections-page section-wrap">
      <Breadcrumbs items={[{ label: "Collections" }]} />
      <header className="route-heading">
        <p className="eyebrow">FLASH CLOTHING / THE EDIT</p>
        <h1>Collections</h1>
        <p>Explore considered pieces, grouped by the way you like to wear them.</p>
      </header>
      <div className="collection-route-grid">
        {categories.map((item, index) => (
          <Link className={`collection-route-card collection-route-card-${index + 1}`} to={item.to} key={item.name}>
            <img src={item.image} alt="" loading="lazy" />
            <span className="collection-route-number">{String(index + 1).padStart(2, "0")}</span>
            <span className="collection-route-caption">
              <small>THE FLASH EDIT</small>
              <b>{item.name}</b>
              <span>Explore the edit ↗</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

export function ProductDetailsPage({ products, loading: catalogLoading, onAdd, onToggleWishlist, wishlist }) {
  const { id } = useParams();
  const catalogProduct = products.find((item) => String(item.id) === id);
  const [remoteProduct, setRemoteProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [selectedSize, setSelectedSize] = useState("");
  const product = catalogProduct || remoteProduct;

  useEffect(() => {
    const controller = new AbortController();
    setRemoteProduct(null);
    setError("");
    setQuantity(1);
    setSelectedSize("");
    if (catalogProduct) {
      setLoading(false);
      return () => controller.abort();
    }

    setLoading(true);
    fetch(`${API_URL}/api/products/${encodeURIComponent(id)}`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        const body = await readResponse(response);
        if (!response.ok)
          throw new Error(body.message || "Could not load this product.");
        setRemoteProduct(body.data);
      })
      .catch((requestError) => {
        if (requestError.name !== "AbortError")
          setError(requestError.message || "Could not load this product.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [catalogProduct, id]);

  if (loading || (catalogLoading && !product))
    return <section className="route-page section-wrap"><div className="state-message" role="status">Loading product details...</div></section>;
  if (error || !product)
    return (
      <section className="route-page section-wrap">
        <Breadcrumbs items={[{ label: "Product" }]} />
        <div className="state-message error-state" role="alert">
          {error || "This product could not be found in the collection."}
          <Link className="text-link" to="/shop">Return to the shop ↗</Link>
        </div>
      </section>
    );

  const isWished = wishlist.includes(String(product.id));
  const sizes = Array.isArray(product.sizes) ? product.sizes : [];

  return (
    <section className="route-page product-detail-page section-wrap">
      <Breadcrumbs items={[{ label: "Shop", to: "/shop" }, { label: product.name }]} />
      <div className="product-detail-layout">
        <div className="product-gallery">
          <img src={productImageUrl(product.imageUrl)} alt={product.name} />
          {Array.isArray(product.gallery) && product.gallery.length > 1 && (
            <div className="product-gallery-thumbs">
              {[product.imageUrl, ...product.gallery].map((image, index) => (
                <img src={productImageUrl(image)} alt={`${product.name}, view ${index + 1}`} key={`${image}-${index}`} />
              ))}
            </div>
          )}
        </div>
        <div className="product-detail-copy">
          <p className="eyebrow">{product.category} / FLASH CLOTHING</p>
          <h1>{product.name}</h1>
          <p className="product-detail-price">{money(product.price)}</p>
          <p className="product-detail-description">
            {product.description || "A considered everyday piece from the FLASH CLOTHING collection."}
          </p>
          {sizes.length > 0 && (
            <div className="product-size-options">
              <span id="product-size-label">Choose a size</span>
              <div role="group" aria-labelledby="product-size-label">
                {PRODUCT_SIZES.filter((size) => sizes.includes(size)).map((size) => (
                  <button
                    className={selectedSize === size ? "size-chip selected" : "size-chip"}
                    key={size}
                    type="button"
                    aria-pressed={selectedSize === size}
                    onClick={() => setSelectedSize(size)}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>
          )}
          <p className="product-stock">
            {product.stock > 0 ? `${product.stock} in stock` : "Currently sold out"}
          </p>
          <div className="product-detail-buy-row">
            <div className="quantity-control" aria-label="Choose quantity">
              <button type="button" aria-label="Decrease quantity" onClick={() => setQuantity((value) => Math.max(1, value - 1))}>−</button>
              <span>{quantity}</span>
              <button type="button" aria-label="Increase quantity" onClick={() => setQuantity((value) => Math.min(product.stock || 1, value + 1))}>+</button>
            </div>
            <button
              className="primary-button"
              type="button"
              disabled={!product.stock || (sizes.length > 0 && !selectedSize)}
              onClick={() => onAdd(product, quantity, selectedSize)}
            >
              {product.stock ? "Add to bag" : "Sold out"} <span>↗</span>
            </button>
            <button
              className={`wishlist-button ${isWished ? "is-wished" : ""}`}
              type="button"
              onClick={() => onToggleWishlist(product)}
              aria-label={isWished ? "Remove from wishlist" : "Add to wishlist"}
              aria-pressed={isWished}
            >
              ♥
            </button>
          </div>
          <div className="product-detail-notes">
            <p>Thoughtful fits. Uncomplicated comfort.</p>
            <p>Availability and price are supplied by the live catalog.</p>
          </div>
        </div>
      </div>
    </section>
  );
}

export function CartPage({
  items,
  count,
  total,
  onUpdateQuantity,
  onUpdateSize,
}) {
  const hasUnselectedSizes = items.some(
    (item) => item.product.sizes?.length > 0 && !item.size,
  );
  return (
    <section className="route-page cart-page section-wrap">
      <Breadcrumbs items={[{ label: "Your bag" }]} />
      <header className="route-heading">
        <p className="eyebrow">YOUR SELECTION / {count} ITEMS</p>
        <h1>Your bag</h1>
      </header>
      {!items.length ? (
        <div className="state-message">
          Your bag is waiting for something good.
          <Link className="text-link" to="/shop">Explore the collection ↗</Link>
        </div>
      ) : (
        <div className="cart-page-layout">
          <div className="cart-page-items">
            {items.map((item) => (
              <article className="cart-page-item" key={item.productId}>
                <Link to={`/product/${item.productId}`}><img src={productImageUrl(item.product.imageUrl)} alt={item.product.name} /></Link>
                <div>
                  <p className="eyebrow">{item.product.category}</p>
                  <h2><Link to={`/product/${item.productId}`}>{item.product.name}</Link></h2>
                  <p>{money(item.product.price)}</p>
                  {Array.isArray(item.product.sizes) && item.product.sizes.length > 0 && (
                    <label className="cart-size-select">
                      Size
                      <select
                        value={item.size || ""}
                        onChange={(event) =>
                          onUpdateSize(item.productId, item.size || "", event.target.value)
                        }
                      >
                        <option value="">Choose size</option>
                        {PRODUCT_SIZES.filter((size) => item.product.sizes.includes(size)).map((size) => (
                          <option key={size} value={size}>{size}</option>
                        ))}
                      </select>
                    </label>
                  )}
                  <div className="quantity-control">
                    <button type="button" aria-label={`Decrease ${item.product.name} quantity`} onClick={() => onUpdateQuantity(item.productId, item.size || "", item.quantity - 1)}>−</button>
                    <span>{item.quantity}</span>
                    <button type="button" aria-label={`Increase ${item.product.name} quantity`} onClick={() => onUpdateQuantity(item.productId, item.size || "", item.quantity + 1)}>+</button>
                    <button className="remove-item" type="button" onClick={() => onUpdateQuantity(item.productId, item.size || "", 0)}>Remove</button>
                  </div>
                </div>
                <strong>{money(Number(item.product.price) * item.quantity)}</strong>
              </article>
            ))}
          </div>
          <aside className="cart-page-summary">
            <p className="eyebrow">ORDER SUMMARY</p>
            <h2>Subtotal <strong>{money(total)}</strong></h2>
            <p>Shipping and any applicable taxes are confirmed at checkout.</p>
            {hasUnselectedSizes ? (
              <p className="form-note">Choose a size for each piece before checkout.</p>
            ) : (
              <Link className="primary-button" to="/checkout">Continue to checkout <span>↗</span></Link>
            )}
            <Link className="text-link" to="/shop">Continue shopping</Link>
          </aside>
        </div>
      )}
    </section>
  );
}

export function AboutPage() {
  return (
    <section className="route-page about-page section-wrap">
      <Breadcrumbs items={[{ label: "About us" }]} />
      <div className="about-hero">
        <p className="eyebrow">FLASH CLOTHING / OUR POINT OF VIEW</p>
        <h1>Everyday,<br /><em>reconsidered.</em></h1>
        <p>Quiet confidence. Considered essentials. Made to move with you.</p>
      </div>
      <div className="about-story-grid">
        <img src="/images/feature-fashion-03.jpg" alt="Editorial portrait for the FLASH CLOTHING collection" loading="lazy" />
        <div>
          <p className="eyebrow">THE FLASH STANDARD</p>
          <h2>Made for your own pace.</h2>
          <p>FLASH CLOTHING is for the ones who make the everyday their own. Thoughtful fits, uncomplicated comfort, and the freedom to show up exactly as you are.</p>
          <p>We believe personal style is built in the details: pieces that feel considered, wear easily, and leave room for you to make them yours.</p>
          <Link className="outline-button" to="/collections">Explore the collections <span>↗</span></Link>
        </div>
      </div>
    </section>
  );
}

export function ContactPage() {
  const [sent, setSent] = useState(false);

  function submitContact(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const subject = encodeURIComponent(`FLASH CLOTHING enquiry: ${form.get("subject")}`);
    const body = encodeURIComponent(
      `Name: ${form.get("name")}\nEmail: ${form.get("email")}\n\n${form.get("message")}`,
    );
    window.location.href = `mailto:contact@flashclothing.com?subject=${subject}&body=${body}`;
    setSent(true);
    event.currentTarget.reset();
  }

  return (
    <section className="route-page contact-page section-wrap">
      <Breadcrumbs items={[{ label: "Contact" }]} />
      <div className="contact-layout">
        <header className="route-heading">
          <p className="eyebrow">WE’RE HERE TO HELP</p>
          <h1>Get in touch.</h1>
          <p>Questions about an order, a product, or the FLASH edit? Send us a note.</p>
          <a className="contact-email" href="mailto:contact@flashclothing.com">contact@flashclothing.com ↗</a>
        </header>
        <form className="route-form" onSubmit={submitContact}>
          <label>Your name<input name="name" autoComplete="name" required maxLength="100" /></label>
          <label>Email address<input name="email" type="email" autoComplete="email" required maxLength="254" /></label>
          <label>Subject<input name="subject" required maxLength="120" /></label>
          <label>Message<textarea name="message" rows="6" required maxLength="3000" /></label>
          <button className="primary-button" type="submit">Write to the team <span>↗</span></button>
          {sent && <p className="form-note" role="status">Your email app is opening with your message.</p>}
        </form>
      </div>
    </section>
  );
}

export function AuthPage({ mode, onSubmit }) {
  const location = useLocation();
  const login = mode === "login";
  return (
    <section className="route-page auth-page section-wrap">
      <Breadcrumbs items={[{ label: login ? "Sign in" : "Create account" }]} />
      <div className="auth-page-card">
        <p className="eyebrow">FLASH CLOTHING / YOUR ACCOUNT</p>
        <h1>{login ? "Welcome back." : "Join the movement."}</h1>
        <p>{login ? "Sign in to save your bag and continue where you left off." : "Create an account to keep your bag and orders together."}</p>
        <form className="route-form" onSubmit={onSubmit}>
          {!login && <label>Your name<input name="name" required minLength="2" maxLength="100" autoComplete="name" /></label>}
          <label>Email address<input name="email" type="email" required autoComplete="email" /></label>
          <label>Password<input name="password" type="password" required minLength="8" autoComplete={login ? "current-password" : "new-password"} /></label>
          <button className="primary-button" type="submit">{login ? "Sign in" : "Create account"} <span>↗</span></button>
        </form>
        <p className="auth-switch">
          {login ? "New to FLASH?" : "Already have an account?"}{" "}
          <Link to={login ? "/register" : "/login"} state={location.state}>{login ? "Create an account" : "Sign in"}</Link>
        </p>
      </div>
    </section>
  );
}

export function AccountPage({ user, onSignOut }) {
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(Boolean(user));
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return undefined;
    }
    const controller = new AbortController();
    fetch(`${API_URL}/api/orders`, {
      credentials: "include",
      signal: controller.signal,
    })
      .then(async (response) => {
        const body = await readResponse(response);
        if (!response.ok)
          throw new Error(body.message || "Could not load your order history.");
        setOrders(Array.isArray(body.data) ? body.data : []);
      })
      .catch((requestError) => {
        if (requestError.name !== "AbortError")
          setError(requestError.message || "Could not load your order history.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [user]);

  if (!user) {
    return (
      <section className="route-page section-wrap">
        <Breadcrumbs items={[{ label: "Account" }]} />
        <div className="state-message">Sign in to view your account and orders.<Link className="text-link" to="/login">Sign in ↗</Link></div>
      </section>
    );
  }

  return (
    <section className="route-page account-page section-wrap">
      <Breadcrumbs items={[{ label: "Account" }]} />
      <header className="account-heading">
        <div><p className="eyebrow">FLASH CLOTHING / YOUR ACCOUNT</p><h1>Good to have you, {user.name || "there"}.</h1></div>
        <button
          className="outline-button"
          type="button"
          onClick={async () => {
            if (await onSignOut()) navigate("/");
          }}
        >
          Sign out
        </button>
      </header>
      <div className="account-profile">
        <p><span>Name</span><strong>{user.name || "—"}</strong></p>
        <p><span>Email</span><strong>{user.email}</strong></p>
      </div>
      <div className="account-orders">
        <div className="section-heading"><div><p className="eyebrow">YOUR ORDER HISTORY</p><h2>Orders</h2></div></div>
        {loading ? <p className="state-message" role="status">Loading your orders...</p> : error ? <p className="state-message error-state" role="alert">{error}</p> : orders.length ? (
          <div className="order-list">
            {orders.map((order) => (
              <article className="order-card" key={order.id || order._id}>
                <div><p className="eyebrow">ORDER {order.id || order._id}</p><small>{new Date(order.createdAt).toLocaleDateString()}</small></div>
                <div>{(order.items || []).map((item) => <p key={`${item.productId}-${item.name}-${item.size || ""}`}>{item.name}{item.size ? ` / ${item.size}` : ""} × {item.quantity}</p>)}</div>
                <strong>{money(order.total)}</strong>
                <span className={`order-status order-status-${order.status || "pending"}`}>{order.status || "pending"}</span>
              </article>
            ))}
          </div>
        ) : <p className="state-message">Your order history will appear here after your first checkout.<Link className="text-link" to="/shop">Explore the collection ↗</Link></p>}
      </div>
    </section>
  );
}

export function CheckoutPage({ user, items, total, onCheckout }) {
  const location = useLocation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submitCheckout(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const form = new FormData(event.currentTarget);
      await onCheckout({
        name: String(form.get("name") || "").trim(),
        email: String(form.get("email") || "").trim(),
        phone: String(form.get("phone") || "").trim(),
        address: String(form.get("address") || "").trim(),
        city: String(form.get("city") || "").trim(),
        region: String(form.get("region") || "").trim(),
        postalCode: String(form.get("postalCode") || "").trim(),
        country: String(form.get("country") || "").trim(),
      });
    } catch (checkoutError) {
      setError(checkoutError.message || "Could not start checkout.");
    } finally {
      setBusy(false);
    }
  }

  if (!user) {
    return (
      <section className="route-page section-wrap">
        <Breadcrumbs items={[{ label: "Checkout" }]} />
        <div className="state-message">Sign in before checking out.<Link className="text-link" to="/login" state={{ from: location }}>Sign in to continue ↗</Link></div>
      </section>
    );
  }

  return (
    <section className="route-page checkout-page section-wrap">
      <Breadcrumbs items={[{ label: "Your bag", to: "/cart" }, { label: "Checkout" }]} />
      <header className="route-heading"><p className="eyebrow">SECURE CHECKOUT</p><h1>Almost yours.</h1></header>
      {!items.length ? (
        <div className="state-message">Your bag is empty.<Link className="text-link" to="/shop">Explore the collection ↗</Link></div>
      ) : (
        <div className="checkout-layout">
          <form className="route-form checkout-form" onSubmit={submitCheckout}>
            <h2>Delivery details</h2>
            <label>Full name<input name="name" defaultValue={user.name || ""} autoComplete="name" required maxLength="100" /></label>
            <label>Email address<input name="email" type="email" defaultValue={user.email || ""} autoComplete="email" required maxLength="254" /></label>
            <label>Phone number<input name="phone" type="tel" autoComplete="tel" required minLength="7" maxLength="24" /></label>
            <label>Street address<input name="address" autoComplete="street-address" required maxLength="240" /></label>
            <div className="checkout-address-row">
              <label>City<input name="city" autoComplete="address-level2" required maxLength="100" /></label>
              <label>State / region<input name="region" autoComplete="address-level1" required maxLength="100" /></label>
            </div>
            <div className="checkout-address-row">
              <label>Postal code<input name="postalCode" autoComplete="postal-code" required maxLength="20" /></label>
              <label>Country<input name="country" autoComplete="country-name" required maxLength="100" /></label>
            </div>
            <p className="checkout-disclaimer">Your delivery details are sent with your order to the store API.</p>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="primary-button" type="submit" disabled={busy}>
              {busy ? "Starting secure payment..." : "Continue to payment"} <span>↗</span>
            </button>
          </form>
          <aside className="checkout-summary">
            <p className="eyebrow">ORDER SUMMARY</p>
            {items.map((item) => (
              <p className="checkout-summary-line" key={`${item.productId}-${item.size || ""}`}>
                <span>{item.product.name}{item.size ? ` / ${item.size}` : ""} × {item.quantity}</span><b>{money(Number(item.product.price) * item.quantity)}</b>
              </p>
            ))}
            <p className="checkout-summary-total"><span>Total</span><strong>{money(total)}</strong></p>
            <small>Payment is processed securely through the configured payment provider.</small>
          </aside>
        </div>
      )}
    </section>
  );
}

export function OrderSuccessPage() {
  const location = useLocation();
  const orderId = location.state?.orderId;
  return (
    <section className="route-page order-success-page section-wrap">
      <p className="eyebrow">FLASH CLOTHING / ORDER CONFIRMED</p>
      <div className="order-success-mark" aria-hidden="true">✓</div>
      <h1>Thank you.</h1>
      <p>{orderId ? `Your order ${orderId} has been paid and confirmed.` : "Your order confirmation is available in your account order history."}</p>
      <div className="order-success-actions">
        <Link className="primary-button" to="/account">View your orders <span>↗</span></Link>
        <Link className="outline-button" to="/shop">Continue shopping</Link>
      </div>
    </section>
  );
}

export function NotFoundPage() {
  return (
    <section className="route-page not-found-page section-wrap">
      <p className="eyebrow">404 / THIS EDIT ISN’T HERE</p>
      <h1>Lost your way?</h1>
      <p>The page may have moved. The FLASH collection is still right here.</p>
      <Link className="primary-button" to="/">Return home <span>↗</span></Link>
    </section>
  );
}
