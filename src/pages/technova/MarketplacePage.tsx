import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShoppingBag, PlusCircle, Star, ShieldAlert, Search, ExternalLink } from 'lucide-react';
import Header from '../../components/Header';
import Footer from '../../components/Footer';
import TechTabs from '../../components/TechTabs';
import ManualPaymentModal, { PaymentRequestRecord, ReceivingMethod } from '../../components/ManualPaymentModal';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';

interface Product {
  id: string;
  seller_id: string;
  seller_name: string;
  title: string;
  category: string;
  description: string;
  price_ngn: number;
  sales_count: number;
  rating_avg: number;
  rating_count: number;
  status?: string;
}

interface Order {
  id: string;
  product_id: string;
  product_title: string;
  category: string;
  delivery_note: string;
  resource_url: string;
  gross_amount_ngn: number;
  status: string;
  dispute_reason?: string | null;
  created_at: string;
}

const CATEGORIES = [
  'All',
  'Digital Courses',
  'Source Code',
  'Website Templates',
  'E-books & Guides',
  'Design Templates',
  'Digital Tools',
];

export const MarketplacePage: React.FC = () => {
  const { user } = useAuthStore();
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [sellerProducts, setSellerProducts] = useState<Product[]>([]);
  const [commissionPct, setCommissionPct] = useState(15);
  const [tab, setTab] = useState<'browse' | 'orders' | 'sell'>('browse');
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Sell form
  const [title, setTitle] = useState('');
  const [sellCategory, setSellCategory] = useState('Digital Courses');
  const [description, setDescription] = useState('');
  const [priceNgn, setPriceNgn] = useState('5000');
  const [deliveryNote, setDeliveryNote] = useState('');
  const [resourceUrl, setResourceUrl] = useState('');

  // Checkout Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [activePayment, setActivePayment] = useState<PaymentRequestRecord | null>(null);
  const [methods, setMethods] = useState<ReceivingMethod[]>([]);

  // Review & dispute inputs
  const [reviewProductId, setReviewProductId] = useState<string | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

  const loadData = useCallback(async () => {
    try {
      const pub = await api.get('/public/catalog');
      setProducts(pub.data?.products || []);
      if (user) {
        const ov = await api.get('/commerce/overview');
        setOrders(ov.data?.orders || []);
        setSellerProducts(ov.data?.sellerProducts || []);
        if (ov.data?.marketplaceCommissionPercent) {
          setCommissionPct(ov.data.marketplaceCommissionPercent);
        }
      }
    } catch {
      // handled silently
    }
  }, [user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filtered = products.filter((p) => {
    const matchesCat = category === 'All' || p.category === category;
    const q = query.trim().toLowerCase();
    const matchesQ = !q || p.title.toLowerCase().includes(q) || p.description.toLowerCase().includes(q);
    return matchesCat && matchesQ;
  });

  const handleBuy = async (productId: string) => {
    setErrorMsg('');
    setSuccessMsg('');
    if (!user) {
      setErrorMsg('Sign in on the Account page to purchase Marketplace products.');
      return;
    }
    try {
      const res = await api.post('/commerce/checkout', {
        purposeType: 'marketplace',
        targetId: productId,
      });
      setActivePayment(res.data.payment);
      setMethods(res.data.methods || []);
      setModalOpen(true);
    } catch (err: unknown) {
      setErrorMsg(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Unable to create checkout.'
      );
    }
  };

  const handleCreateListing = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    try {
      await api.post('/marketplace/products', {
        title,
        category: sellCategory,
        description,
        priceNgn: Number(priceNgn),
        deliveryNote: deliveryNote || 'Delivered immediately upon manual payment verification.',
        resourceUrl,
      });
      setTitle('');
      setDescription('');
      setDeliveryNote('');
      setResourceUrl('');
      setSuccessMsg('Product published to the TECHNOVA Marketplace.');
      await loadData();
    } catch (err: unknown) {
      setErrorMsg(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Unable to publish listing.'
      );
    }
  };

  const handleDispute = async (orderId: string) => {
    const reason = window.prompt('Describe the issue with this order for moderator review:');
    if (!reason) return;
    try {
      await api.post(`/marketplace/orders/${orderId}/dispute`, { reason });
      setSuccessMsg('Dispute logged for administrator review.');
      await loadData();
    } catch {
      setErrorMsg('Could not submit dispute.');
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewProductId) return;
    try {
      await api.post('/marketplace/reviews', {
        productId: reviewProductId,
        rating: reviewRating,
        comment: reviewComment,
      });
      setReviewProductId(null);
      setReviewComment('');
      setSuccessMsg('Verified buyer review saved.');
      await loadData();
    } catch (err: unknown) {
      setErrorMsg(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Review could not be submitted.'
      );
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#090B0E] text-[#0F172A] dark:text-[#F8FAFC]">
      <Header />

      <main className="animate-screen-enter flex-1 mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 space-y-6">
        <div className="space-y-4">
          <div>
            <h1 className="font-heading text-2xl font-bold">TECHNOVA Digital Marketplace</h1>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
              Legitimate Nigerian &amp; global templates, courses, source code, and study tools · {commissionPct}% platform fee on sales.
            </p>
          </div>

          <TechTabs
            tabs={[
              { id: 'browse', label: 'Catalog', count: products.length },
              { id: 'orders', label: 'My Orders', count: orders.length },
              { id: 'sell', label: 'Seller Studio' },
            ]}
            activeId={tab}
            onChange={(id) => setTab(id as 'browse' | 'orders' | 'sell')}
            ariaLabel="Marketplace sections"
          />
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-[#B91C1C]/30 bg-[#FEF2F2] dark:bg-[#EF4444]/10 p-3.5 text-xs text-[#B91C1C] dark:text-[#FCA5A5]">
            {errorMsg}
          </div>
        )}
        {successMsg && (
          <div className="rounded-xl border border-[#059669]/30 bg-[#ECFDF5] dark:bg-[#10B981]/10 p-3.5 text-xs text-[#059669] dark:text-[#10B981]">
            {successMsg}
          </div>
        )}

        {tab === 'browse' && (
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
              <div className="flex flex-wrap gap-1.5">
                {CATEGORIES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCategory(c)}
                    className={`min-h-[36px] rounded-lg px-3 text-xs font-medium cursor-pointer border ${
                      category === c
                        ? 'border-[#059669] dark:border-[#10B981] bg-[#ECFDF5] dark:bg-[#10B981]/15 text-[#059669] dark:text-[#10B981]'
                        : 'border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] text-[#475569] dark:text-[#94A3B8]'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>

              <div className="relative sm:w-64">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search products..."
                  className="w-full min-h-[40px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] pl-9 pr-3 text-xs outline-none focus:border-[#059669]"
                />
              </div>
            </div>

            {filtered.length === 0 ? (
              <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-8 text-center text-xs text-[#64748B]">
                No marketplace items match your filter.
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {filtered.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 flex flex-col justify-between space-y-4"
                  >
                    <div className="space-y-2">
                      <div className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                        {item.category} · By {item.seller_name}
                      </div>
                      <h2 className="font-heading text-base font-bold leading-snug">{item.title}</h2>
                      <p className="text-xs text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                        {item.description}
                      </p>
                    </div>

                    <div className="space-y-3 pt-2 border-t border-[#E2E8F0] dark:border-[#1E252E]">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-lg font-bold tabular-nums text-[#059669] dark:text-[#10B981]">
                          ₦{item.price_ngn.toLocaleString('en-NG')}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs text-[#64748B] dark:text-[#94A3B8]">
                          <Star size={13} className="text-[#F59E0B]" />
                          <span className="font-mono tabular-nums">
                            {item.rating_count > 0 ? `${item.rating_avg} (${item.rating_count})` : 'New'}
                          </span>
                          <span>· {item.sales_count} sold</span>
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => void handleBuy(item.id)}
                        className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#059669] dark:bg-[#10B981] text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer"
                      >
                        <ShoppingBag size={14} />
                        <span>Purchase Product</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {tab === 'orders' && (
          <section className="space-y-4">
            {!user ? (
              <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-6 text-xs">
                <Link to="/account" className="text-[#059669] font-semibold">
                  Sign in
                </Link>{' '}
                to view your fulfilled digital orders and submit verified buyer reviews.
              </div>
            ) : orders.length === 0 ? (
              <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-6 text-xs text-[#64748B]">
                You have no completed Marketplace orders yet. Confirmed payments automatically unlock downloads here.
              </div>
            ) : (
              <div className="space-y-3">
                {orders.map((o) => (
                  <div
                    key={o.id}
                    className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-heading text-base font-bold">{o.product_title}</div>
                        <div className="text-xs text-[#64748B]">
                          {o.category} · ₦{o.gross_amount_ngn.toLocaleString('en-NG')} · Status: {o.status}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {o.status === 'fulfilled' && (
                          <>
                            <button
                              type="button"
                              onClick={() => setReviewProductId(o.product_id)}
                              className="min-h-[36px] rounded-lg border border-[#E2E8F0] dark:border-[#1E252E] px-3 text-xs font-semibold cursor-pointer"
                            >
                              Leave Verified Review
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDispute(o.id)}
                              className="min-h-[36px] rounded-lg border border-[#B91C1C]/30 px-3 text-xs font-semibold text-[#B91C1C] cursor-pointer"
                            >
                              Report Issue
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#090B0E] p-3 text-xs space-y-1">
                      <div className="font-semibold">Delivery Access Note</div>
                      <p className="text-[#475569] dark:text-[#94A3B8]">{o.delivery_note}</p>
                      {o.resource_url && (
                        <a
                          href={o.resource_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-[#059669] dark:text-[#10B981] pt-1"
                        >
                          <span>Open Product Resource</span>
                          <ExternalLink size={12} />
                        </a>
                      )}
                      {o.dispute_reason && (
                        <p className="text-[#B91C1C] pt-1">Dispute reason: {o.dispute_reason}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {reviewProductId && (
              <form
                onSubmit={handleSubmitReview}
                className="rounded-2xl border border-[#059669]/40 bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3"
              >
                <div className="font-heading text-sm font-bold">Submit Verified Purchaser Review</div>
                <div className="flex items-center gap-3">
                  <label className="text-xs font-medium">Rating:</label>
                  <select
                    value={reviewRating}
                    onChange={(e) => setReviewRating(Number(e.target.value))}
                    className="min-h-[38px] rounded-lg border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs"
                  >
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>
                        {n} Stars
                      </option>
                    ))}
                  </select>
                </div>
                <textarea
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  rows={2}
                  required
                  placeholder="Share honest feedback on product quality..."
                  className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] p-3 text-xs"
                />
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="min-h-[40px] rounded-xl bg-[#059669] px-4 text-xs font-semibold text-white cursor-pointer"
                  >
                    Publish Review
                  </button>
                  <button
                    type="button"
                    onClick={() => setReviewProductId(null)}
                    className="min-h-[40px] rounded-xl border border-[#E2E8F0] px-4 text-xs cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </section>
        )}

        {tab === 'sell' && (
          <section className="grid gap-6 lg:grid-cols-12">
            <form
              onSubmit={handleCreateListing}
              className="lg:col-span-7 rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-center gap-2 font-heading text-base font-bold">
                <PlusCircle size={17} className="text-[#059669] dark:text-[#10B981]" />
                <span>Publish a Digital Product</span>
              </div>

              {!user ? (
                <p className="text-xs text-[#64748B]">Sign in on the Account page to publish Marketplace products.</p>
              ) : (
                <>
                  {!['plus', 'pro'].includes(user.subscription_tier) && user.role !== 'admin' && (
                    <div className="flex items-start gap-2 rounded-xl border border-[#F59E0B]/40 bg-[#FFFBEB] dark:bg-[#F59E0B]/10 p-3 text-xs text-[#92400E] dark:text-[#FCD34D]">
                      <ShieldAlert size={15} className="shrink-0 mt-0.5" />
                      <span>
                        Marketplace selling requires <strong>TECHNOVA Plus</strong> or <strong>Pro</strong>.{' '}
                        <Link to="/billing" className="underline font-semibold">
                          Upgrade tier →
                        </Link>
                      </span>
                    </div>
                  )}

                  <label className="block space-y-1">
                    <span className="text-xs font-medium">Product Title</span>
                    <input
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      required
                      placeholder="Nigerian SME Accounting & Tax Spreadsheet Bundle"
                      className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3.5 text-sm"
                    />
                  </label>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block space-y-1">
                      <span className="text-xs font-medium">Category</span>
                      <select
                        value={sellCategory}
                        onChange={(e) => setSellCategory(e.target.value)}
                        className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-sm"
                      >
                        {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-medium">Price (NGN, min ₦500)</span>
                      <input
                        type="number"
                        min={500}
                        value={priceNgn}
                        onChange={(e) => setPriceNgn(e.target.value)}
                        required
                        className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3.5 font-mono text-sm"
                      />
                    </label>
                  </div>

                  <label className="block space-y-1">
                    <span className="text-xs font-medium">Description</span>
                    <textarea
                      rows={3}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      required
                      placeholder="Clear description of what buyers receive..."
                      className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] p-3 text-sm"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-medium">Delivery Instructions (shown after payment verification)</span>
                    <input
                      value={deliveryNote}
                      onChange={(e) => setDeliveryNote(e.target.value)}
                      placeholder="Access instructions or license key guidance"
                      className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3.5 text-sm"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-medium">Resource Download Link (optional HTTPS URL)</span>
                    <input
                      type="url"
                      value={resourceUrl}
                      onChange={(e) => setResourceUrl(e.target.value)}
                      placeholder="https://..."
                      className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3.5 text-xs font-mono"
                    />
                  </label>

                  <p className="text-[11px] text-[#64748B]">
                    Content policy: Stolen, cracked, pirated, infringing, or malicious software listings are automatically rejected.
                  </p>

                  <button
                    type="submit"
                    className="w-full min-h-[44px] rounded-xl bg-[#059669] dark:bg-[#10B981] text-sm font-semibold text-white dark:text-[#06150E] cursor-pointer"
                  >
                    Publish Product Listing
                  </button>
                </>
              )}
            </form>

            <div className="lg:col-span-5 rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3">
              <h3 className="font-heading text-sm font-bold">Your Seller Earnings &amp; Listings</h3>
              <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#090B0E] p-3.5 flex items-center justify-between">
                <span className="text-xs text-[#64748B]">Net Seller Balance</span>
                <span className="font-mono text-lg font-bold tabular-nums text-[#059669] dark:text-[#10B981]">
                  ₦{(user?.marketplace_earnings_ngn || 0).toLocaleString('en-NG')}
                </span>
              </div>
              {sellerProducts.length === 0 ? (
                <p className="text-xs text-[#64748B]">You have not published any digital products yet.</p>
              ) : (
                <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E252E]">
                  {sellerProducts.map((sp) => (
                    <div key={sp.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-semibold truncate">{sp.title}</div>
                        <div className="text-[#64748B]">{sp.sales_count} sales · {sp.status}</div>
                      </div>
                      <span className="font-mono font-semibold">₦{sp.price_ngn.toLocaleString('en-NG')}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}
      </main>

      <ManualPaymentModal
        open={modalOpen}
        payment={activePayment}
        methods={methods}
        onClose={() => setModalOpen(false)}
        onSubmitted={() => void loadData()}
      />

      <Footer />
    </div>
  );
};

export default MarketplacePage;
