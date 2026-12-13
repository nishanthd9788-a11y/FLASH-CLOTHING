import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Breadcrumbs } from "./CommercePages.jsx";

const API_URL = import.meta.env.VITE_API_URL || "";
const PRODUCT_CATEGORIES = [
  "T-Shirts",
  "Full Sleeve T-Shirts",
  "Half Sleeve T-Shirts",
  "Jerseys",
  "Jackets",
];
const PRODUCT_SIZES = ["XS", "S", "M", "L", "XL", "XXL"];
const emptyForm = () => ({
  name: "",
  category: PRODUCT_CATEGORIES[0],
  description: "",
  price: "",
  stock: "",
  sizes: [],
  imageUrl: "",
  featured: false,
});

async function readResponse(response) {
  try {
    return await response.json();
  } catch {
    if (!response.ok)
      throw new Error(`The request failed (${response.status}).`);
    throw new Error("The server returned an invalid response.");
  }
}

function imageUrl(path) {
  if (typeof path === "string" && path.startsWith("/uploads/") && API_URL)
    return `${API_URL.replace(/\/$/, "")}${path}`;
  return path;
}

function money(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);
}

export default function AdminProductsPage({ user }) {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (user?.role !== "admin") {
      setLoading(false);
      return undefined;
    }
    const controller = new AbortController();
    const params = new URLSearchParams();
    if (query.trim()) params.set("search", query.trim());
    if (category) params.set("category", category);
    setLoading(true);
    setError("");
    fetch(`${API_URL}/api/admin/products?${params}`, {
      credentials: "include",
      signal: controller.signal,
    })
      .then(async (response) => {
        const body = await readResponse(response);
        if (!response.ok)
          throw new Error(body.message || "Could not load products.");
        setProducts(Array.isArray(body.data) ? body.data : []);
      })
      .catch((requestError) => {
        if (requestError.name !== "AbortError")
          setError(requestError.message || "Could not load products.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [category, query, refreshKey, user]);

  if (!user)
    return (
      <section className="route-page section-wrap">
        <Breadcrumbs items={[{ label: "Product management" }]} />
        <div className="state-message">
          Sign in with an administrator account to manage the catalog.
          <Link
            className="text-link"
            to="/login"
            state={{ from: "/admin/products" }}
          >
            Administrator sign in ↗
          </Link>
        </div>
      </section>
    );

  if (user.role !== "admin")
    return (
      <section className="route-page section-wrap">
        <Breadcrumbs items={[{ label: "Product management" }]} />
        <div className="state-message error-state" role="alert">
          Administrator access is required to manage products.
          <Link className="text-link" to="/">
            Return to the storefront ↗
          </Link>
        </div>
      </section>
    );

  function updateField(event) {
    const { name, value, checked, type } = event.target;
    setForm((current) => ({
      ...current,
      [name]: type === "checkbox" ? checked : value,
    }));
  }

  function toggleSize(size) {
    setForm((current) => ({
      ...current,
      sizes: current.sizes.includes(size)
        ? current.sizes.filter((item) => item !== size)
        : [...current.sizes, size],
    }));
  }

  async function uploadImage(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const upload = new FormData();
      upload.append("image", file);
      const response = await fetch(`${API_URL}/api/admin/products/images`, {
        method: "POST",
        credentials: "include",
        body: upload,
      });
      const body = await readResponse(response);
      if (!response.ok)
        throw new Error(body.message || "Could not upload this image.");
      setForm((current) => ({ ...current, imageUrl: body.data.imageUrl }));
      setMessage("Product image uploaded.");
    } catch (uploadError) {
      setError(uploadError.message || "Could not upload this image.");
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  }

  function editProduct(product) {
    setEditingId(String(product.id));
    setForm({
      name: product.name,
      category: product.category,
      description: product.description || "",
      price: String(product.price),
      stock: String(product.stock),
      sizes: Array.isArray(product.sizes) ? product.sizes : [],
      imageUrl: product.imageUrl,
      featured: Boolean(product.featured),
    });
    setMessage("");
    setError("");
    document.querySelector(".admin-product-form")?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  async function saveProduct(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    const payload = {
      ...form,
      price: Number(form.price),
      stock: Number(form.stock),
    };
    try {
      const response = await fetch(
        editingId
          ? `${API_URL}/api/admin/products/${encodeURIComponent(editingId)}`
          : `${API_URL}/api/admin/products`,
        {
          method: editingId ? "PATCH" : "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const body = response.status === 204 ? {} : await readResponse(response);
      if (!response.ok)
        throw new Error(body.message || "Could not save this product.");
      setForm(emptyForm());
      setEditingId(null);
      setMessage(editingId ? "Product updated." : "Product added.");
      setRefreshKey((value) => value + 1);
    } catch (saveError) {
      setError(saveError.message || "Could not save this product.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteProduct(product) {
    if (!window.confirm(`Remove "${product.name}" from the active catalog?`))
      return;
    setError("");
    setMessage("");
    try {
      const response = await fetch(
        `${API_URL}/api/admin/products/${encodeURIComponent(product.id)}`,
        { method: "DELETE", credentials: "include" },
      );
      if (!response.ok) {
        const body = await readResponse(response);
        throw new Error(body.message || "Could not remove this product.");
      }
      setMessage("Product removed.");
      setRefreshKey((value) => value + 1);
    } catch (deleteError) {
      setError(deleteError.message || "Could not remove this product.");
    }
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(emptyForm());
    setError("");
    setMessage("");
  }

  return (
    <section className="route-page admin-products-page section-wrap">
      <Breadcrumbs items={[{ label: "Product management" }]} />
      <header className="route-heading admin-products-heading">
        <p className="eyebrow">FLASH CLOTHING / ADMIN</p>
        <h1>Product management</h1>
        <p>Manage the five clothing categories and their available sizes.</p>
      </header>

      <form className="admin-product-form" onSubmit={saveProduct}>
        <div className="admin-form-heading">
          <div>
            <p className="eyebrow">{editingId ? "EDIT PRODUCT" : "NEW PRODUCT"}</p>
            <h2>{editingId ? "Update this piece." : "Add a piece."}</h2>
          </div>
          {editingId && (
            <button className="outline-button" type="button" onClick={cancelEdit}>
              Cancel edit
            </button>
          )}
        </div>
        <div className="admin-form-grid">
          <label>
            Product name
            <input
              name="name"
              value={form.name}
              onChange={updateField}
              required
              minLength="2"
              maxLength="160"
            />
          </label>
          <label>
            Category
            <select name="category" value={form.category} onChange={updateField}>
              {PRODUCT_CATEGORIES.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
          </label>
          <label>
            Price (INR)
            <input
              name="price"
              type="number"
              value={form.price}
              onChange={updateField}
              min="0"
              step="0.01"
              required
            />
          </label>
          <label>
            Stock
            <input
              name="stock"
              type="number"
              value={form.stock}
              onChange={updateField}
              min="0"
              step="1"
              required
            />
          </label>
          <label className="admin-description-field">
            Description
            <textarea
              name="description"
              value={form.description}
              onChange={updateField}
              maxLength="2000"
              rows="4"
            />
          </label>
          <fieldset className="admin-size-field">
            <legend>Available sizes</legend>
            <div className="admin-size-options">
              {PRODUCT_SIZES.map((size) => (
                <label key={size}>
                  <input
                    type="checkbox"
                    checked={form.sizes.includes(size)}
                    onChange={() => toggleSize(size)}
                  />
                  <span>{size}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <label className="admin-upload-field">
            Product image (JPEG, PNG, or WebP; up to 5 MB)
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={uploadImage}
            />
            {uploading && <span role="status">Uploading image…</span>}
            {form.imageUrl && (
              <img src={imageUrl(form.imageUrl)} alt="Product image preview" />
            )}
          </label>
          <label className="admin-featured-field">
            <input
              name="featured"
              type="checkbox"
              checked={form.featured}
              onChange={updateField}
            />
            Feature this product on the homepage
          </label>
        </div>
        {!form.imageUrl && <p className="form-note">Upload a product image before saving.</p>}
        {!form.sizes.length && <p className="form-note">Choose at least one available size.</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        {message && <p className="form-note" role="status">{message}</p>}
        <button
          className="primary-button"
          type="submit"
          disabled={saving || uploading || !form.imageUrl || !form.sizes.length}
        >
          {saving ? "Saving…" : editingId ? "Save changes" : "Add product"} <span>↗</span>
        </button>
      </form>

      <div className="admin-catalog-toolbar">
        <label>
          Search products
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search the catalog"
          />
        </label>
        <label>
          Category
          <select value={category} onChange={(event) => setCategory(event.target.value)}>
            <option value="">All allowed categories</option>
            {PRODUCT_CATEGORIES.map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="admin-product-list" aria-live="polite">
        {loading ? (
          <p className="state-message" role="status">Loading products…</p>
        ) : error && !products.length ? (
          <p className="state-message error-state" role="alert">{error}</p>
        ) : products.length ? (
          products.map((product) => (
            <article className="admin-product-row" key={product.id}>
              <img src={imageUrl(product.imageUrl)} alt="" />
              <div className="admin-product-info">
                <p className="eyebrow">{product.category}</p>
                <h3>{product.name}</h3>
                <p>{money(product.price)} <span>·</span> {product.stock} in stock</p>
                {product.sizes?.length > 0 && (
                  <small>Sizes: {product.sizes.join(" / ")}</small>
                )}
              </div>
              <div className="admin-product-actions">
                <button className="outline-button" type="button" onClick={() => editProduct(product)}>
                  Edit
                </button>
                <button className="admin-delete-button" type="button" onClick={() => deleteProduct(product)}>
                  Remove
                </button>
              </div>
            </article>
          ))
        ) : (
          <p className="state-message">No products in this catalog filter.</p>
        )}
      </div>
    </section>
  );
}
