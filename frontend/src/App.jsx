import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Link,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  AboutPage,
  AccountPage,
  AuthPage,
  CartPage,
  CheckoutPage,
  CollectionsPage,
  ContactPage,
  NotFoundPage,
  OrderSuccessPage,
  ProductDetailsPage,
  ProductListingPage,
} from "./CommercePages.jsx";
import AdminProductsPage from "./AdminProductsPage.jsx";

const API_URL = import.meta.env.VITE_API_URL || "";
const categoryFilters = [
  { label: "All pieces", value: "All", apiCategory: "" },
  {
    label: "T-Shirts",
    value: "T-Shirts",
    apiCategory: "T-Shirts",
    matches: (product) => product.category === "T-Shirts",
  },
  {
    label: "Full Sleeve T-Shirts",
    value: "Full Sleeve T-Shirts",
    apiCategory: "Full Sleeve T-Shirts",
    matches: (product) => product.category === "Full Sleeve T-Shirts",
  },
  {
    label: "Half Sleeve T-Shirts",
    value: "Half Sleeve T-Shirts",
    apiCategory: "Half Sleeve T-Shirts",
    matches: (product) => product.category === "Half Sleeve T-Shirts",
  },
  {
    label: "Jerseys",
    value: "Jerseys",
    apiCategory: "Jerseys",
    matches: (product) => product.category === "Jerseys",
  },
  {
    label: "Jackets",
    value: "Jackets",
    apiCategory: "Jackets",
    matches: (product) => product.category === "Jackets",
  },
];
const categoryCards = [
  {
    name: "T-Shirts",
    image: "category-tshirts.jpg",
    to: "/collections/t-shirts",
  },
  {
    name: "Full Sleeve T-Shirts",
    image: "feature-fashion-03.jpg",
    to: "/collections/full-sleeve",
  },
  {
    name: "Half Sleeve T-Shirts",
    image: "category-tshirts-aesthetic.jpg",
    to: "/collections/half-sleeve",
  },
  {
    name: "Jerseys",
    image: "feature-fashion-04.jpg",
    to: "/collections/jerseys",
  },
  {
    name: "Jackets",
    image: "category-jackets-aesthetic.jpg",
    to: "/collections/jackets",
  },
];
const collectionLinks = [
  {
    name: "T-Shirts",
    image: "/images/category-tshirts.jpg",
    to: "/collections/t-shirts",
  },
  {
    name: "Full Sleeve T-Shirts",
    image: "/images/feature-fashion-04.jpg",
    to: "/collections/full-sleeve",
  },
  {
    name: "Half Sleeve T-Shirts",
    image: "/images/category-tshirts-aesthetic.jpg",
    to: "/collections/half-sleeve",
  },
  {
    name: "Jerseys",
    image: "/images/feature-fashion-04.jpg",
    to: "/collections/jerseys",
  },
  {
    name: "Jackets",
    image: "/images/category-jackets-aesthetic.jpg",
    to: "/collections/jackets",
  },
];
const heroImage = "/images/feature-fashion-05.jpg";
const productRequests = new Map();
const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

function readStored(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch (error) {
    console.error(`Could not read saved ${key}.`, error);
    return fallback;
  }
}

function money(value) {
  return currencyFormatter.format(Number(value) || 0);
}

function productImageUrl(imageUrl) {
  if (typeof imageUrl === "string" && imageUrl.startsWith("/uploads/") && API_URL)
    return `${API_URL.replace(/\/$/, "")}${imageUrl}`;
  return imageUrl;
}

async function readApiResponse(response) {
  try {
    return await response.json();
  } catch {
    if (!response.ok)
      throw new Error(
        `API request failed (${response.status}). Make sure the backend is running and the database is initialized.`,
      );
    throw new Error("The API returned an invalid response. Please try again.");
  }
}

function getProducts(url) {
  const existingRequest = productRequests.get(url);
  if (existingRequest) return existingRequest;

  const request = (async () => {
    const response = await fetch(url);
    const body = await readApiResponse(response);
    if (!response.ok)
      throw new Error(body.message || "Could not load products.");
    return Array.isArray(body.data) ? body.data : [];
  })();

  productRequests.set(url, request);
  request
    .finally(() => {
      if (productRequests.get(url) === request) productRequests.delete(url);
    })
    .catch(() => {});
  return request;
}

function Bolt({ className = "" }) {
  return (
    <svg className={className} viewBox="0 0 40 60" aria-hidden="true">
      <path
        d="M5 6h13c13 0 21 9 21 24S31 54 18 54H5V6Zm8 8v32h5c8 0 13-6 13-16s-5-16-13-16h-5Z"
        fill="currentColor"
        fillRule="evenodd"
      />
    </svg>
  );
}

function HeartIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M20.8 8.7c0 5.2-8.8 10-8.8 10s-8.8-4.8-8.8-10A4.6 4.6 0 0 1 12 6.1a4.6 4.6 0 0 1 8.8 2.6Z" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="10.8" cy="10.8" r="6.8" />
      <path d="m16 16 4.5 4.5" />
    </svg>
  );
}

const HeroSection = memo(function HeroSection() {
  return (
    <section className="hero" id="home">
      <div className="hero-image-wrap">
        <img
          className="hero-image"
          src={heroImage}
          alt="Camel-toned jacket on a hanger in an editorial studio photograph"
          fetchpriority="high"
          decoding="async"
        />
      </div>
      <div className="hero-shade" aria-hidden="true" />
      <p className="hero-index">VOL. 01 <span>/</span> DUSKRY EDITION</p>
      <div className="hero-content">
        <p className="hero-kicker"><Bolt /> DUSKRY CLOTHZ — NEW SEASON</p>
        <h1>MADE TO<br /><em>MOVE</em><br />YOUR WAY.</h1>
        <p className="hero-description">
          A sharper point of view. Everyday pieces, designed to feel like you.
        </p>
        <div className="hero-actions">
          <Link className="primary-button" to="/shop">
            Explore the collection <span>↗</span>
          </Link>
          <Link className="hero-text-link" to="/about">
            Discover our story <span>↗</span>
          </Link>
        </div>
        <p className="hero-note"><span>01</span> A considered wardrobe for the unapologetic.</p>
      </div>
      <div className="hero-product-note">
        <span className="hero-product-line" />
        <p>THE EVERYDAY EDIT <b>001—026</b></p>
        <Link to="/new-arrivals" aria-label="Explore the latest arrivals">↘</Link>
      </div>
      <Link className="hero-scroll" to="/collections" aria-label="Explore collections">
        SCROLL TO EXPLORE <span>↓</span>
      </Link>
    </section>
  );
});

const FeaturedProductCard = memo(function FeaturedProductCard({
  product,
  onSelect,
  onAdd,
  isWished,
  onToggleWishlist,
}) {
  const hasSizes = Array.isArray(product.sizes) && product.sizes.length > 0;
  return (
    <article className="featured-card" data-reveal>
      <button
        className="featured-image"
        onClick={() => onSelect(product)}
        aria-label={`View ${product.name} details`}
      >
        <img
          src={productImageUrl(product.imageUrl)}
          alt={product.name}
          loading="lazy"
          decoding="async"
        />
        <span>DUSKRY FAVOURITE ↗</span>
      </button>
      <button
        className={`wishlist-button ${isWished ? "is-wished" : ""}`}
        onClick={() => onToggleWishlist(product)}
        aria-label={isWished ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
        aria-pressed={isWished}
      >
        <HeartIcon />
      </button>
      <div className="featured-info">
        <div>
          <p className="product-category">{product.category}</p>
          <h3>{product.name}</h3>
        </div>
        <strong>{money(product.price)}</strong>
      </div>
      <button
        className="add-button"
        disabled={product.stock === 0}
        onClick={() => (hasSizes ? onSelect(product) : onAdd(product))}
      >
        {product.stock === 0 ? "Sold out" : hasSizes ? "Choose size" : "Add to bag"} <span>+</span>
      </button>
    </article>
  );
});

const ProductCard = memo(function ProductCard({
  product,
  index,
  onSelect,
  onAdd,
  isWished,
  onToggleWishlist,
}) {
  const hasSizes = Array.isArray(product.sizes) && product.sizes.length > 0;
  return (
    <article
      className="product-card"
      data-reveal
      style={{ "--card-index": index }}
    >
      <button
        className="product-image"
        onClick={() => onSelect(product)}
        aria-label={`View ${product.name} details`}
      >
        <img
          src={productImageUrl(product.imageUrl)}
          alt={product.name}
          loading="lazy"
          decoding="async"
        />
        <span className="product-badge">
          {index < 2 ? "NEW DROP" : product.category}
        </span>
        <span className="quick-view">Quick view ↗</span>
      </button>
      <button
        className={`wishlist-button ${isWished ? "is-wished" : ""}`}
        onClick={() => onToggleWishlist(product)}
        aria-label={isWished ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
        aria-pressed={isWished}
      >
        <HeartIcon />
      </button>
      <div className="product-info">
        <div>
          <p className="product-category">{product.category}</p>
          <h3>{product.name}</h3>
          {product.rating != null &&
            product.rating !== "" &&
            Number.isFinite(Number(product.rating)) && (
            <p className="product-rating" aria-label={`${product.rating} out of 5 stars`}>
              <span aria-hidden="true">★</span> {Number(product.rating).toFixed(1)}
            </p>
          )}
        </div>
        <span className="product-price">{money(product.price)}</span>
      </div>
      <button
        className="add-button"
        disabled={product.stock === 0}
        onClick={() => (hasSizes ? onSelect(product) : onAdd(product))}
      >
        {product.stock === 0 ? "Sold out" : hasSizes ? "Choose size" : "Add to bag"} <span>+</span>
      </button>
    </article>
  );
});

function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [productError, setProductError] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [sort, setSort] = useState("newest");
  const [cart, setCart] = useState(() => readStored("flash-cart", []));
  const [wishlist, setWishlist] = useState(() =>
    readStored("flash-wishlist", []),
  );
  const [showWishlist, setShowWishlist] = useState(false);
  const [user, setUser] = useState(() => readStored("flash-user", null));
  const [cartOpen, setCartOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState("home");
  const latestProductRequest = useRef(0);
  const cartRef = useRef(cart);
  const arrivalRailRef = useRef(null);
  const sessionCheckStarted = useRef(false);
  cartRef.current = cart;

  const routeCategory = {
    "/collections/t-shirts": "T-Shirts",
    "/collections/full-sleeve": "Full Sleeve T-Shirts",
    "/collections/half-sleeve": "Half Sleeve T-Shirts",
    "/collections/jerseys": "Jerseys",
    "/collections/jackets": "Jackets",
  }[location.pathname] || "All";
  const needsProductData =
    location.pathname === "/" ||
    location.pathname === "/shop" ||
    location.pathname === "/new-arrivals" ||
    location.pathname === "/wishlist" ||
    location.pathname === "/cart" ||
    location.pathname === "/checkout" ||
    location.pathname.startsWith("/collections/");

  useEffect(() => {
    setCategory(routeCategory);
    setShowWishlist(location.pathname === "/wishlist");
    setMenuOpen(false);
    if (location.pathname !== "/")
      setActiveSection("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [location.pathname, routeCategory]);

  const fetchProducts = useCallback(async () => {
    const requestId = ++latestProductRequest.current;
    setLoading(true);
    setProductError("");
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set("search", query.trim());
      const selectedFilter = categoryFilters.find(
        (filter) => filter.value === category,
      );
      if (selectedFilter?.apiCategory)
        params.set("category", selectedFilter.apiCategory);
      const data = await getProducts(`${API_URL}/api/products?${params}`);
      if (requestId === latestProductRequest.current) setProducts(data);
    } catch (error) {
      if (requestId === latestProductRequest.current) {
        setProductError(
          error.message || "Could not reach the product service.",
        );
        setProducts([]);
      }
    } finally {
      if (requestId === latestProductRequest.current) setLoading(false);
    }
  }, [query, category]);

  useEffect(() => {
    if (!needsProductData) {
      setLoading(false);
      setProductError("");
      return undefined;
    }
    const delay = query.trim() ? 300 : 0;
    const timeout = window.setTimeout(fetchProducts, delay);
    return () => window.clearTimeout(timeout);
  }, [fetchProducts, location.pathname, needsProductData, query]);
  useEffect(() => {
    localStorage.setItem("flash-cart", JSON.stringify(cart));
  }, [cart]);
  useEffect(() => {
    localStorage.setItem("flash-wishlist", JSON.stringify(wishlist));
  }, [wishlist]);
  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 24);
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);
  useEffect(() => {
    if (location.pathname !== "/") return undefined;
    const sectionIds = [
      "home",
      "shop",
      "new-arrivals",
      "collections",
      "about",
      "community",
      "contact",
    ];
    const sections = sectionIds
      .map((id) => document.getElementById(id))
      .filter(Boolean);
    const observer = new IntersectionObserver(
      (entries) => {
        const current = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (current) setActiveSection(current.target.id);
      },
      { rootMargin: "-25% 0px -65% 0px" },
    );
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, [location.pathname]);
  useEffect(() => {
    const elements = document.querySelectorAll("[data-reveal]");
    if (!("IntersectionObserver" in window)) {
      elements.forEach((element) => element.classList.add("is-visible"));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 },
    );
    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [location.pathname, products, category, showWishlist]);
  useEffect(() => {
    const image = document.querySelector(".editorial-image");
    if (!image || window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      return;
    let frame = 0;
    const updateParallax = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        const bounds = image.parentElement.getBoundingClientRect();
        const progress =
          (window.innerHeight - bounds.top) / (window.innerHeight + bounds.height);
        const offset = (progress - 0.5) * 34;
        image.style.transform = `translate3d(0, ${offset}px, 0) scale(1.08)`;
        frame = 0;
      });
    };
    updateParallax();
    window.addEventListener("scroll", updateParallax, { passive: true });
    window.addEventListener("resize", updateParallax);
    return () => {
      window.removeEventListener("scroll", updateParallax);
      window.removeEventListener("resize", updateParallax);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [location.pathname]);
  useEffect(() => {
    if (
      !user &&
      !["/account", "/checkout"].includes(location.pathname)
    )
      return undefined;
    if (sessionCheckStarted.current) return undefined;
    sessionCheckStarted.current = true;
    localStorage.removeItem("flash-token");
    fetch(`${API_URL}/api/auth/me`, { credentials: "include" })
      .then(async (response) => {
        if (response.status === 401) {
          localStorage.removeItem("flash-user");
          setUser(null);
          return;
        }
        const body = await readApiResponse(response);
        if (!response.ok)
          throw new Error(body.message || "Could not verify your account.");
        localStorage.setItem("flash-user", JSON.stringify(body.data.user));
        setUser(body.data.user);
      })
      .catch((error) => {
        console.error("Could not verify the account session.", error);
      });
    return undefined;
  }, [location.pathname, user]);

  const productsById = useMemo(
    () => new Map(products.map((product) => [String(product.id), product])),
    [products],
  );
  const cartItems = useMemo(
    () =>
      cart
        .map((entry) => {
          const product =
            productsById.get(String(entry.productId)) || entry.product;
          return product ? { ...entry, product } : null;
        })
        .filter(Boolean),
    [cart, productsById],
  );
  const hasUnselectedSizes = cartItems.some(
    (item) => item.product.sizes?.length > 0 && !item.size,
  );
  const cartCount = cart.reduce((total, item) => total + item.quantity, 0);
  const total = cartItems.reduce(
    (sum, item) => sum + Number(item.product.price) * item.quantity,
    0,
  );
  const featured = useMemo(
    () => products.filter((product) => product.featured).slice(0, 4),
    [products],
  );
  const newArrivals = useMemo(() => products.slice(0, 8), [products]);
  const wishlistProducts = useMemo(
    () => products.filter((product) => wishlist.includes(String(product.id))),
    [products, wishlist],
  );
  const customerReviews = useMemo(
    () =>
      products
        .flatMap((product) =>
          Array.isArray(product.reviews)
            ? product.reviews.map((review) => ({
                ...review,
                productName: product.name,
              }))
            : [],
        )
        .filter((review) => review && review.comment && review.author)
        .slice(0, 3),
    [products],
  );
  const visibleProducts = useMemo(() => {
    const selectedFilter = categoryFilters.find(
      (filter) => filter.value === category,
    );
    return products.filter((product) => {
      const matchesCategory =
        !selectedFilter?.matches || selectedFilter.matches(product);
      const matchesWishlist =
        !showWishlist || wishlist.includes(String(product.id));
      return matchesCategory && matchesWishlist;
    });
  }, [products, category, showWishlist, wishlist]);
  const toggleWishlist = useCallback((product) => {
    const productId = String(product.id);
    setWishlist((current) =>
      current.includes(productId)
        ? current.filter((id) => id !== productId)
        : [...current, productId],
    );
  }, []);
  function changeCategory(value) {
    setCategory(value);
    setShowWishlist(false);
    if (location.pathname.startsWith("/collections/"))
      navigate("/shop");
  }

  function focusSearch() {
    setMenuOpen(false);
    setShowWishlist(false);
    setCategory("All");
    navigate("/shop");
    window.setTimeout(
      () => document.querySelector(".route-search input")?.focus(),
      350,
    );
  }

  function handleNewsletter(event) {
    event.preventDefault();
    const email = new FormData(event.currentTarget).get("newsletter-email");
    const subject = encodeURIComponent("DUSKRY CLOTHZ newsletter");
    const body = encodeURIComponent(`Please add ${email} to the mailing list.`);
    window.location.href = `mailto:contact@flashclothing.com?subject=${subject}&body=${body}`;
    setNotice("Your email app is opening to send your subscription request.");
    event.currentTarget.reset();
  }

  const addToCart = useCallback(
    (product, amount = 1, selectedSize = "") => {
      const availableSizes = Array.isArray(product.sizes) ? product.sizes : [];
      if (
        (availableSizes.length > 0 && !availableSizes.includes(selectedSize)) ||
        (availableSizes.length === 0 && selectedSize)
      ) {
        setNotice("Choose an available size before adding this piece.");
        return;
      }
      if (product.stock < amount) {
        setNotice("This piece is currently sold out.");
        return;
      }
      const existing = cartRef.current.find(
        (item) =>
          String(item.productId) === String(product.id) &&
          (item.size || "") === selectedSize,
      );
      const quantity = existing
        ? Math.min(existing.quantity + amount, product.stock ?? 99)
        : amount;
      setCart((current) => {
        const currentItem = current.find(
          (item) =>
            String(item.productId) === String(product.id) &&
            (item.size || "") === selectedSize,
        );
        if (currentItem)
          return current.map((item) =>
            String(item.productId) === String(product.id) &&
            (item.size || "") === selectedSize
              ? { ...item, quantity }
              : item,
          );
        return [
          ...current,
          { productId: product.id, size: selectedSize, quantity, product },
        ];
      });
      if (user) {
        fetch(`${API_URL}/api/cart/items`, {
          method: "PUT",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ productId: product.id, quantity, size: selectedSize }),
        })
          .then(async (response) => {
            if (!response.ok) {
              const body = await readApiResponse(response);
              throw new Error(
                body.message || "Could not save this item to your account.",
              );
            }
          })
          .catch((error) => setNotice(error.message));
      }
      setNotice(`${product.name} added to your bag.`);
      window.setTimeout(() => setNotice(""), 2500);
    },
    [user],
  );
  const renderProductCard = useCallback(
    (product, index) => (
      <ProductCard
        key={product.id}
        product={product}
        index={index}
        onSelect={(item) => navigate(`/product/${item.id}`)}
        onAdd={addToCart}
        isWished={wishlist.includes(String(product.id))}
        onToggleWishlist={toggleWishlist}
      />
    ),
    [addToCart, navigate, toggleWishlist, wishlist],
  );

  function updateQuantity(productId, size, quantity) {
    const item = cartRef.current.find(
      (entry) =>
        String(entry.productId) === String(productId) &&
        (entry.size || "") === size,
    );
    if (quantity > (item?.product?.stock ?? Number.MAX_SAFE_INTEGER)) {
      setNotice("That quantity exceeds the available stock.");
      return;
    }
    setCart((current) =>
      quantity < 1
        ? current.filter(
            (item) =>
              String(item.productId) !== String(productId) ||
              (item.size || "") !== size,
          )
        : current.map((item) =>
            String(item.productId) === String(productId) &&
            (item.size || "") === size
              ? { ...item, quantity }
              : item,
          ),
    );
    if (user) {
      const request =
        quantity < 1
          ? fetch(`${API_URL}/api/cart/items/${productId}?size=${encodeURIComponent(size)}`, {
              method: "DELETE",
              credentials: "include",
            })
          : fetch(`${API_URL}/api/cart/items`, {
              method: "PUT",
              credentials: "include",
              headers: {
                "Content-Type": "application/json",
              },
              body: JSON.stringify({ productId, quantity, size }),
            });
      request
        .then(async (response) => {
          if (!response.ok) {
            const body = await readApiResponse(response);
            throw new Error(body.message || "Could not update your saved bag.");
          }
        })
        .catch((error) => setNotice(error.message));
    }
  }

  async function updateCartSize(productId, oldSize, newSize) {
    if (!newSize) return;
    const item = cartRef.current.find(
        (entry) =>
          String(entry.productId) === String(productId) &&
          (entry.size || "") === oldSize,
    );
    if (!item || !item.product.sizes?.includes(newSize)) {
        setNotice("Choose an available size for this product.");
        return;
    }
    const existing = cartRef.current.find(
        (entry) =>
          String(entry.productId) === String(productId) &&
          (entry.size || "") === newSize,
    );
    const quantity = Math.min(
        (existing?.quantity || 0) + item.quantity,
        item.product.stock,
    );
    setCart((current) => {
        if (existing)
          return current
            .filter(
              (entry) =>
                String(entry.productId) !== String(productId) ||
                (entry.size || "") !== oldSize,
            )
            .map((entry) =>
              String(entry.productId) === String(productId) &&
              (entry.size || "") === newSize
                ? { ...entry, quantity }
                : entry,
            );
        return current.map((entry) =>
          String(entry.productId) === String(productId) &&
          (entry.size || "") === oldSize
            ? { ...entry, size: newSize }
            : entry,
        );
    });
    if (user) {
        try {
          const saveResponse = await fetch(`${API_URL}/api/cart/items`, {
            method: "PUT",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ productId, quantity, size: newSize }),
          });
          if (!saveResponse.ok) {
            const body = await readApiResponse(saveResponse);
            throw new Error(body.message || "Could not save your selected size.");
          }
          const removeResponse = await fetch(
            `${API_URL}/api/cart/items/${productId}?size=${encodeURIComponent(oldSize)}`,
            { method: "DELETE", credentials: "include" },
          );
          if (!removeResponse.ok) {
            const body = await readApiResponse(removeResponse);
            throw new Error(body.message || "Could not remove the previous size.");
          }
        } catch (error) {
          setNotice(error.message);
        }
    }
  }

  async function syncServerCart() {
    const guestCart = cart;
    for (const item of guestCart) {
      const response = await fetch(`${API_URL}/api/cart/items`, {
        method: "PUT",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          productId: item.productId,
          quantity: item.quantity,
          size: item.size || "",
        }),
      });
      if (!response.ok) {
        const body = await readApiResponse(response);
        throw new Error(
          body.message || "Could not save your bag to your account.",
        );
      }
    }
    const response = await fetch(`${API_URL}/api/cart`, {
      credentials: "include",
    });
    if (!response.ok)
      throw new Error("Signed in, but could not load your saved cart.");
    const body = await readApiResponse(response);
    setCart(
      (body.data || []).map((item) => ({
        productId: item.productId,
        size: item.size || "",
        quantity: item.quantity,
        product: item.product,
      })),
    );
  }

  async function handleAuth(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const payload = Object.fromEntries(form.entries());
    const authMode = location.pathname === "/register" ? "register" : "login";
    try {
      const response = await fetch(`${API_URL}/api/auth/${authMode}`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await readApiResponse(response);
      if (!response.ok)
        throw new Error(body.message || "Authentication failed.");
      localStorage.setItem("flash-user", JSON.stringify(body.data.user));
      setUser(body.data.user);
      await syncServerCart();
      setNotice(
        `Welcome${body.data.user.name ? `, ${body.data.user.name}` : ""}!`,
      );
      const destination =
        location.state?.from?.pathname ||
        location.state?.from ||
        "/account";
      navigate(
        typeof destination === "string" ? destination : "/account",
        { replace: true },
      );
    } catch (error) {
      setNotice(error.message);
    }
  }

  async function handleCheckout(shippingAddress) {
    if (!user) {
      navigate("/login", { state: { from: "/checkout" } });
      throw new Error("Sign in or create an account before checkout.");
    }
    if (!cartItems.length) throw new Error("Your bag is empty.");
    if (
      cartItems.some(
        (item) => item.product.sizes?.length > 0 && !item.size,
      )
    )
      throw new Error("Choose a size for each clothing item before checkout.");
    setNotice("Creating your order...");
    try {
      const response = await fetch(`${API_URL}/api/orders`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          items: cart.map(({ productId, quantity, size }) => ({
            productId,
            quantity,
            size: size || "",
          })),
          shippingAddress,
        }),
      });
      const body = await readApiResponse(response);
      if (!response.ok)
        throw new Error(body.message || "Could not create the order.");
      const paymentResponse = await fetch(
        `${API_URL}/api/orders/${body.data.id}/payment`,
        {
          method: "POST",
          credentials: "include",
        },
      );
      const payment = await readApiResponse(paymentResponse);
      if (!paymentResponse.ok)
        throw new Error(payment.message || "Could not start payment.");
      if (!window.Razorpay) {
        await new Promise((resolve, reject) => {
          const script = document.createElement("script");
          script.src = "https://checkout.razorpay.com/v1/checkout.js";
          script.onload = resolve;
          script.onerror = () =>
            reject(
              new Error(
                "Could not load the Razorpay checkout. Check your connection and try again.",
              ),
            );
          document.body.appendChild(script);
        });
      }
      const checkout = new window.Razorpay({
        key: payment.data.keyId,
        amount: payment.data.amount,
        currency: payment.data.currency,
        name: "DUSKRY CLOTHZ",
        description: `Order ${body.data.id}`,
        order_id: payment.data.gatewayOrderId,
        handler: async (details) => {
          try {
            const verification = await fetch(
              `${API_URL}/api/orders/${body.data.id}/verify-payment`,
              {
                method: "POST",
                credentials: "include",
                headers: {
                  "Content-Type": "application/json",
                },
                body: JSON.stringify(details),
              },
            );
            const result = await readApiResponse(verification);
            if (!verification.ok)
              throw new Error(result.message || "Payment verification failed.");
            setCart([]);
            setCartOpen(false);
            setNotice(`Order ${body.data.id} paid successfully. Thank you!`);
            navigate("/order-success", {
              state: { orderId: body.data.id },
              replace: true,
            });
          } catch (error) {
            setNotice(error.message);
          }
        },
        modal: {
          ondismiss: () =>
            setNotice(
              "Payment window closed. Your order remains pending; you can retry checkout.",
            ),
        },
        theme: { color: "#6D011A" },
      });
      checkout.on("payment.failed", (event) =>
        setNotice(
          event.error?.description ||
            "Payment failed. Your order remains pending.",
        ),
      );
      checkout.open();
    } catch (error) {
      setNotice(error.message);
      throw error;
    }
  }

  async function signOut() {
    try {
      const response = await fetch(`${API_URL}/api/auth/logout`, {
        method: "POST",
        credentials: "include",
      });
      if (!response.ok && response.status !== 401) {
        const body = await readApiResponse(response);
        throw new Error(body.message || "Could not sign out.");
      }
    } catch (error) {
      setNotice(error.message || "Could not sign out.");
      return false;
    }
    localStorage.removeItem("flash-user");
    setUser(null);
    setNotice("You have signed out.");
    return true;
  }

  return (
    <>
      <header className={`site-header ${isScrolled ? "is-scrolled" : ""}`}>
        <Link className="brand" to="/" aria-label="DUSKRY CLOTHZ home">
          <Bolt className="brand-bolt" />
          <span>
            <b>DUSKRY</b>
            <small>CLOTHZ</small>
          </span>
        </Link>
        <button
          className="mobile-toggle"
          aria-label={menuOpen ? "Close navigation" : "Open navigation"}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(!menuOpen)}
        >
          <i />
          <i />
          <i />
        </button>
        <nav
          className={menuOpen ? "main-nav open" : "main-nav"}
          aria-label="Main navigation"
        >
          <Link className={location.pathname === "/" && activeSection === "home" ? "active" : ""} onClick={() => setMenuOpen(false)} to="/">Home</Link>
          <Link className={location.pathname === "/shop" ? "active" : ""} onClick={() => setMenuOpen(false)} to="/shop">Shop</Link>
          <Link className={location.pathname === "/new-arrivals" ? "active" : ""} onClick={() => setMenuOpen(false)} to="/new-arrivals">New arrivals</Link>
          <Link className={location.pathname.startsWith("/collections") ? "active" : ""} onClick={() => setMenuOpen(false)} to="/collections">Collections</Link>
          <Link className={location.pathname === "/about" ? "active" : ""} onClick={() => setMenuOpen(false)} to="/about">About</Link>
          <Link className={location.pathname === "/contact" ? "active" : ""} onClick={() => setMenuOpen(false)} to="/contact">Contact</Link>
          {user?.role === "admin" && (
            <Link
              className={location.pathname.startsWith("/admin") ? "active" : ""}
              onClick={() => setMenuOpen(false)}
              to="/admin/products"
            >
              Admin
            </Link>
          )}
        </nav>
        <div className="header-actions">
          <button className="icon-button" onClick={focusSearch} aria-label="Search products">
            <SearchIcon />
          </button>
          <button
            className={`icon-button wishlist-nav ${showWishlist ? "is-active" : ""}`}
            onClick={() => navigate("/wishlist")}
            aria-label={`Wishlist, ${wishlist.length} saved items`}
            aria-pressed={location.pathname === "/wishlist"}
          >
            <HeartIcon />
            {wishlist.length > 0 && <b>{wishlist.length}</b>}
          </button>
          <Link className="icon-button account-button" to={user ? "/account" : "/login"} aria-label={user ? "Account" : "Sign in"}>
            <svg viewBox="0 0 24 24">
              <circle cx="12" cy="8" r="4" />
              <path d="M4 21c0-4 4-7 8-7s8 3 8 7" />
            </svg>
            <span>{user ? "Account" : "Sign in"}</span>
          </Link>
          <button
            className="icon-button bag-button"
            onClick={() => setCartOpen(true)}
            aria-label={`Open bag, ${cartCount} items`}
          >
            <svg viewBox="0 0 24 24">
              <path d="M4 8h16l-1 13H5L4 8Z" />
              <path d="M9 9V6a3 3 0 0 1 6 0v3" />
            </svg>
            <span>Bag</span>
            <b className="cart-count">{cartCount}</b>
          </button>
        </div>
      </header>

      <Routes>
      <Route path="/" element={<main>
        <HeroSection />

        <section className="collection-feature section-wrap" id="collections" data-reveal>
          <div className="collection-feature-heading">
            <p className="eyebrow">01 / THE DUSKRY EDIT</p>
            <span>ISSUE NO. 01 — EVERYDAY, RECONSIDERED</span>
          </div>
          <div className="collection-feature-grid">
            <div className="collection-art">
              <img
                src="/images/category-tshirts-aesthetic.jpg"
                alt="A considered T-shirt in an editorial studio photograph"
                loading="lazy"
                decoding="async"
              />
              <span className="art-index">A STUDY IN FORM <b>01—03</b></span>
              <div className="collection-art-inset">
                <img
                  src="/images/feature-fashion-03.jpg"
                  alt="Editorial portrait in a clean white T-shirt"
                  loading="lazy"
                  decoding="async"
                />
              </div>
            </div>
            <div className="collection-feature-copy">
              <p className="eyebrow">THE NEW UNIFORM</p>
              <h2>Less noise.<br /><em>More you.</em></h2>
              <p>
                Quiet essentials with a point of view. Build a wardrobe that
                works hard, wears easy, and never needs an introduction.
              </p>
              <Link className="outline-button" to="/collections">
                Explore the edit <span>↗</span>
              </Link>
              <div className="collection-edition"><Bolt /> DUSKRY / 01 <span>EST. FOR EVERY DAY</span></div>
            </div>
          </div>
        </section>

        <section className="editorial-campaign" data-reveal>
          <div className="editorial-image-wrap">
            <img
              className="editorial-image"
              src="/images/feature-fashion-03.jpg"
              alt="Close editorial portrait of a model in a clean white T-shirt"
              loading="lazy"
              decoding="async"
            />
          </div>
          <div className="editorial-overlay" />
          <div className="editorial-copy">
            <p className="eyebrow">02 / BEYOND THE ORDINARY</p>
            <h2>Wear what<br /><em>moves you.</em></h2>
            <Link className="editorial-link" to="/about">A note on the DUSKRY point of view <span>↗</span></Link>
          </div>
          <span className="editorial-side-note">AESTHETIC / AUTHENTIC / ALWAYS YOURS</span>
        </section>

        <section className="arrivals-section section-wrap" id="new-arrivals" data-reveal>
          <div className="arrivals-heading">
            <div>
              <p className="eyebrow">03 / JUST LANDED</p>
              <h2>New <em>perspective.</em></h2>
            </div>
            <div className="arrivals-controls">
              <Link className="text-link" to="/new-arrivals">Shop all <span>↗</span></Link>
              <button
                className="round-control"
                onClick={() => arrivalRailRef.current?.scrollBy({ left: -360, behavior: "smooth" })}
                aria-label="Scroll arrivals left"
              >←</button>
              <button
                className="round-control"
                onClick={() => arrivalRailRef.current?.scrollBy({ left: 360, behavior: "smooth" })}
                aria-label="Scroll arrivals right"
              >→</button>
            </div>
          </div>
          {loading ? (
            <div className="rail-message" role="status"><span className="loader"><Bolt /></span> Curating the latest drop...</div>
          ) : !productError && newArrivals.length > 0 ? (
            <div className="arrival-rail" ref={arrivalRailRef} aria-label="Latest arrivals">
              {newArrivals.map((product, index) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  index={index}
                  onSelect={(item) => navigate(`/product/${item.id}`)}
                  onAdd={addToCart}
                  isWished={wishlist.includes(String(product.id))}
                  onToggleWishlist={toggleWishlist}
                />
              ))}
            </div>
          ) : (
            <div className="rail-message">
              The latest pieces will appear here as soon as the collection is available.
            </div>
          )}
        </section>

        <section className="category-section section-wrap" id="categories" data-reveal>
          <div className="category-intro">
            <p className="eyebrow">04 / FIND YOUR FREQUENCY</p>
            <h2>Choose your<br /><em>own direction.</em></h2>
            <Link className="text-link" to="/shop">Browse every piece <span>↗</span></Link>
          </div>
          <div className="category-grid">
            {categoryCards.map(({ name, image, to }, index) => (
              <Link
                className={`category-card category-card-${index + 1}`}
                key={name}
                to={to}
              >
                <img src={`/images/${image}`} alt="" loading="lazy" />
                <span className="category-number">{String(index + 1).padStart(2, "0")}</span>
                <span className="category-name">{name}<b>↗</b></span>
              </Link>
            ))}
          </div>
        </section>

        <section className="brand-story section-wrap" id="about" data-reveal>
          <div className="story-index"><Bolt /><span>05 / OUR POINT OF VIEW</span></div>
          <div className="story-copy">
            <p className="eyebrow">THE DUSKRY STANDARD</p>
            <h2>Made for your<br /><em>own pace.</em></h2>
            <p>
              DUSKRY CLOTHZ is for the ones who make the everyday their own.
              Thoughtful fits, uncomplicated comfort, and the freedom to show up
              exactly as you are.
            </p>
            <Link className="outline-button" to="/shop">Find your fit <span>↗</span></Link>
          </div>
          <div className="story-image">
            <img src="/images/category-tshirts.jpg" alt="A DUSKRY CLOTHZ T-shirt from the everyday edit" loading="lazy" />
            <span>EVERYDAY, RECONSIDERED</span>
          </div>
          <span className="story-watermark">DUSKRY</span>
        </section>

        <section className="featured-section section-wrap" id="featured" data-reveal>
          <div className="section-heading">
            <div>
              <p className="eyebrow">06 / THE DUSKRY SELECTION</p>
              <h2>Pieces with <em>presence.</em></h2>
            </div>
            <Link className="text-link" to="/shop">View the full collection <span>↗</span></Link>
          </div>
          {!loading && !productError && featured.length > 0 && (
            <div className="featured-grid">
              {featured.map((product) => (
                <FeaturedProductCard
                  key={product.id}
                  product={product}
                  onSelect={(item) => navigate(`/product/${item.id}`)}
                  onAdd={addToCart}
                  isWished={wishlist.includes(String(product.id))}
                  onToggleWishlist={toggleWishlist}
                />
              ))}
            </div>
          )}
        </section>

        <section className="reviews-section section-wrap" id="community" data-reveal>
          <div className="reviews-heading">
            <p className="eyebrow">07 / THE COMMUNITY</p>
            <h2>Worn your way.<br /><em>Shared honestly.</em></h2>
            <p>A space for verified customer feedback, kept honest and unfiltered.</p>
          </div>
          {customerReviews.length ? (
            <div className="reviews-grid">
              {customerReviews.map((review, index) => (
                <article className="review-card" key={`${review.author}-${index}`}>
                  {review.rating != null && review.rating !== "" && Number.isFinite(Number(review.rating)) && (
                    <span className="review-stars" aria-label={`${Number(review.rating).toFixed(1)} out of 5 stars`}>
                      ★ {Number(review.rating).toFixed(1)} / 5
                    </span>
                  )}
                  <blockquote>“{review.comment}”</blockquote>
                  <p>{review.author}<small>{review.productName}</small></p>
                </article>
              ))}
            </div>
          ) : (
            <div className="reviews-empty">
              <span>“</span>
              <p>We’ll let our customers speak here.<br /><b>No reviews have been published yet.</b></p>
              <small>When verified customer reviews are available, they’ll appear in this space.</small>
            </div>
          )}
        </section>
      </main>} />
      <Route
        path="/shop"
        element={
          <main>
            <ProductListingPage
              title="Shop"
              eyebrow="THE COMPLETE DUSKRY EDIT"
              description="Explore the full collection and find the pieces that feel like you."
              products={visibleProducts}
              loading={loading}
              error={productError}
              category={category}
              categories={categoryFilters}
              onCategoryChange={changeCategory}
              query={query}
              onQueryChange={setQuery}
              sort={sort}
              onSortChange={setSort}
              onRetry={fetchProducts}
              renderProductCard={renderProductCard}
            />
          </main>
        }
      />
      <Route
        path="/new-arrivals"
        element={
          <main>
            <ProductListingPage
              title="New arrivals"
              eyebrow="JUST LANDED"
              description="Fresh pieces from the latest DUSKRY CLOTHZ drop."
              products={newArrivals}
              loading={loading}
              error={productError}
              category="All"
              categories={categoryFilters}
              onCategoryChange={changeCategory}
              query={query}
              onQueryChange={setQuery}
              sort={sort}
              onSortChange={setSort}
              onRetry={fetchProducts}
              renderProductCard={renderProductCard}
            />
          </main>
        }
      />
      <Route
        path="/collections"
        element={<main><CollectionsPage categories={collectionLinks} /></main>}
      />
      <Route
        path="/collections/t-shirts"
        element={
          <main>
            <ProductListingPage
              title="T-Shirts"
              eyebrow="THE T-SHIRT EDIT"
              products={visibleProducts}
              loading={loading}
              error={productError}
              category={category}
              categories={categoryFilters}
              onCategoryChange={changeCategory}
              query={query}
              onQueryChange={setQuery}
              sort={sort}
              onSortChange={setSort}
              onRetry={fetchProducts}
              renderProductCard={renderProductCard}
            />
          </main>
        }
      />
      <Route
        path="/collections/full-sleeve"
        element={
          <main>
            <ProductListingPage
              title="Full Sleeve T-Shirts"
              eyebrow="THE LONG-SLEEVE EDIT"
              products={visibleProducts}
              loading={loading}
              error={productError}
              category={category}
              categories={categoryFilters}
              onCategoryChange={changeCategory}
              query={query}
              onQueryChange={setQuery}
              sort={sort}
              onSortChange={setSort}
              onRetry={fetchProducts}
              renderProductCard={renderProductCard}
            />
          </main>
        }
      />
      <Route
        path="/collections/half-sleeve"
        element={
          <main>
            <ProductListingPage
              title="Half Sleeve T-Shirts"
              eyebrow="THE HALF-SLEEVE EDIT"
              products={visibleProducts}
              loading={loading}
              error={productError}
              category={category}
              categories={categoryFilters}
              onCategoryChange={changeCategory}
              query={query}
              onQueryChange={setQuery}
              sort={sort}
              onSortChange={setSort}
              onRetry={fetchProducts}
              renderProductCard={renderProductCard}
            />
          </main>
        }
      />
      <Route
        path="/collections/jerseys"
        element={
          <main>
            <ProductListingPage
              title="Jerseys"
              eyebrow="THE JERSEY EDIT"
              products={visibleProducts}
              loading={loading}
              error={productError}
              category={category}
              categories={categoryFilters}
              onCategoryChange={changeCategory}
              query={query}
              onQueryChange={setQuery}
              sort={sort}
              onSortChange={setSort}
              onRetry={fetchProducts}
              renderProductCard={renderProductCard}
            />
          </main>
        }
      />
      <Route
        path="/collections/jackets"
        element={
          <main>
            <ProductListingPage
              title="Jackets"
              eyebrow="THE OUTER LAYER"
              products={visibleProducts}
              loading={loading}
              error={productError}
              category={category}
              categories={categoryFilters}
              onCategoryChange={changeCategory}
              query={query}
              onQueryChange={setQuery}
              sort={sort}
              onSortChange={setSort}
              onRetry={fetchProducts}
              renderProductCard={renderProductCard}
            />
          </main>
        }
      />
      <Route
        path="/product/:id"
        element={
          <main>
            <ProductDetailsPage
              products={products}
              loading={loading}
              onAdd={addToCart}
              onToggleWishlist={toggleWishlist}
              wishlist={wishlist}
            />
          </main>
        }
      />
      <Route
        path="/wishlist"
        element={
          <main>
            <ProductListingPage
              title="Your wishlist"
              eyebrow="YOUR SAVED EDIT"
              description="Pieces you have saved for another look."
              products={wishlistProducts}
              loading={loading}
              error={productError}
              category="All"
              categories={categoryFilters}
              onCategoryChange={changeCategory}
              query={query}
              onQueryChange={setQuery}
              sort={sort}
              onSortChange={setSort}
              onRetry={fetchProducts}
              renderProductCard={renderProductCard}
              showFilters={false}
            />
          </main>
        }
      />
      <Route
        path="/cart"
        element={
          <main>
            <CartPage
              items={cartItems}
              count={cartCount}
              total={total}
              onUpdateQuantity={updateQuantity}
              onUpdateSize={updateCartSize}
            />
          </main>
        }
      />
      <Route path="/about" element={<main><AboutPage /></main>} />
      <Route path="/contact" element={<main><ContactPage /></main>} />
      <Route path="/login" element={<main><AuthPage mode="login" onSubmit={handleAuth} /></main>} />
      <Route path="/register" element={<main><AuthPage mode="register" onSubmit={handleAuth} /></main>} />
      <Route
        path="/account"
        element={<main><AccountPage user={user} onSignOut={signOut} /></main>}
      />
      <Route
        path="/checkout"
        element={
          <main>
            <CheckoutPage
              user={user}
              items={cartItems}
              total={total}
              onCheckout={handleCheckout}
            />
          </main>
        }
      />
      <Route
        path="/admin/products"
        element={<main><AdminProductsPage user={user} /></main>}
      />
      <Route path="/order-success" element={<main><OrderSuccessPage /></main>} />
      <Route path="*" element={<main><NotFoundPage /></main>} />
      </Routes>

      <footer className="site-footer" id="contact" data-reveal>
        <div className="footer-main">
          <div className="footer-brand-block">
            <Link className="brand footer-brand" to="/">
              <Bolt className="brand-bolt" />
              <span>
                <b>DUSKRY</b>
                <small>CLOTHZ</small>
              </span>
            </Link>
            <p>Quiet confidence. Considered essentials. Made to move with you.</p>
            <div className="footer-socials" aria-label="Social media">
              <a href="https://www.instagram.com/" target="_blank" rel="noreferrer" aria-label="Instagram">
                <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="18" cy="6" r="1" /></svg>
              </a>
              <a href="https://www.tiktok.com/" target="_blank" rel="noreferrer" aria-label="TikTok">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3v11.2a4.2 4.2 0 1 1-3.7-4.1" /><path d="M14 3c.4 3.1 2.3 5.1 5.5 5.4" /></svg>
              </a>
            </div>
          </div>
          <div className="footer-column">
            <p className="footer-heading">Explore</p>
            <Link to="/shop">Shop all</Link>
            <Link to="/new-arrivals">New arrivals</Link>
            <Link to="/collections">Collections</Link>
            <Link to="/about">Our story</Link>
          </div>
          <div className="footer-column">
            <p className="footer-heading">Customer care</p>
            <a href="mailto:contact@flashclothing.com">Contact support</a>
            <a href="mailto:contact@flashclothing.com?subject=Shipping%20question">Shipping</a>
            <a href="mailto:contact@flashclothing.com?subject=Returns%20question">Returns & exchanges</a>
            <a href="mailto:contact@flashclothing.com">Order assistance</a>
          </div>
          <div className="footer-newsletter">
            <p className="footer-heading">The DUSKRY letter</p>
            <p>New drops, considered edits and notes from the studio.</p>
            <form onSubmit={handleNewsletter}>
              <label className="visually-hidden" htmlFor="newsletter-email">Email address</label>
              <input
                id="newsletter-email"
                name="newsletter-email"
                type="email"
                placeholder="Your email address"
                autoComplete="email"
                required
              />
              <button className="newsletter-submit" type="submit" aria-label="Request newsletter subscription">↗</button>
            </form>
            <small>Opens an email to request your subscription.</small>
          </div>
        </div>
        <div className="footer-bottom">
          <small>© 2026 DUSKRY CLOTHZ. ALL RIGHTS RESERVED.</small>
          <span>Designed for your own pace.</span>
          <Link to="/contact">Contact</Link>
        </div>
      </footer>

      {notice && (
        <div className="toast" role="status">
          {notice}
          <button aria-label="Dismiss" onClick={() => setNotice("")}>
            ×
          </button>
        </div>
      )}

      {cartOpen && (
        <div className="modal-backdrop" onClick={() => setCartOpen(false)}>
          <aside
            className="cart-drawer"
            onClick={(event) => event.stopPropagation()}
            aria-label="Shopping bag"
          >
            <div className="drawer-header">
              <div>
                <p className="eyebrow">YOUR SELECTION</p>
                <h2>
                  Your bag <span>({cartCount})</span>
                </h2>
              </div>
              <button
                className="close-button"
                onClick={() => setCartOpen(false)}
                aria-label="Close bag"
              >
                ×
              </button>
            </div>
            {cartItems.length === 0 ? (
              <div className="empty-cart">
                <p>Your bag is waiting for something good.</p>
                <Link className="text-link" to="/cart" onClick={() => setCartOpen(false)}>
                  View your bag
                </Link>
              </div>
            ) : (
              <>
                <div className="cart-lines">
                  {cartItems.map((item) => (
                    <article className="cart-line" key={`${item.productId}-${item.size || ""}`}>
                      <img src={productImageUrl(item.product.imageUrl)} alt="" />
                      <div className="cart-line-info">
                        <h3>{item.product.name}</h3>
                        <p>{money(item.product.price)}</p>
                        {Array.isArray(item.product.sizes) &&
                          item.product.sizes.length > 0 && (
                            <label className="cart-size-select">
                              Size
                              <select
                                value={item.size || ""}
                                onChange={(event) =>
                                  updateCartSize(
                                    item.productId,
                                    item.size || "",
                                    event.target.value,
                                  )
                                }
                              >
                                <option value="">Choose size</option>
                                {item.product.sizes.map((size) => (
                                  <option key={size} value={size}>
                                    {size}
                                  </option>
                                ))}
                              </select>
                            </label>
                          )}
                        {item.size && <p>Selected: {item.size}</p>}
                        <div className="quantity-control">
                          <button
                            aria-label="Decrease quantity"
                            onClick={() =>
                              updateQuantity(item.productId, item.size || "", item.quantity - 1)
                            }
                          >
                            −
                          </button>
                          <span>{item.quantity}</span>
                          <button
                            aria-label="Increase quantity"
                            onClick={() =>
                              updateQuantity(item.productId, item.size || "", item.quantity + 1)
                            }
                          >
                            +
                          </button>
                          <button
                            className="remove-item"
                            onClick={() => updateQuantity(item.productId, item.size || "", 0)}
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
                <div className="cart-summary">
                  <p>
                    <span>Subtotal</span>
                    <b>{money(total)}</b>
                  </p>
                  <small>Shipping and taxes calculated at checkout.</small>
                  {hasUnselectedSizes ? (
                    <p className="form-note">Choose a size for each piece before checkout.</p>
                  ) : (
                    <Link
                      className="primary-button checkout-button"
                      to="/checkout"
                      onClick={() => setCartOpen(false)}
                    >
                      Continue to checkout <span>↗</span>
                    </Link>
                  )}
                  <Link className="text-link" to="/cart" onClick={() => setCartOpen(false)}>
                    View full bag
                  </Link>
                </div>
              </>
            )}
          </aside>
        </div>
      )}

    </>
  );
}

export default App;
