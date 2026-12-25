// Monetization boundary. In the browser these are mock flows so the game is testable;
// the Capacitor shell overrides them by defining window.RiftAds / window.RiftIAP (see README).

export const PRODUCTS = {
    remove_ads: { name: 'Thẻ Bỏ Quảng Cáo', price: '$2.99', desc: 'Nhận mọi phần thưởng quảng cáo ngay, không cần xem.' },
    starter_pack: { name: 'Gói Khởi Đầu', price: '$0.99', desc: 'Kỵ sĩ 3★ + Song Đao Hắc Tinh + 5 thuốc + 500 Ngọc.' },
    gem_pack: { name: 'Gói 1,000 Ngọc Hắc Tinh', price: '$1.99', desc: 'Đủ mở ngay gói Triệu Hồi ×10 Hắc Tinh Cao Cấp.' },
    aura_crimson: { name: 'Hào Quang Đỏ Huyết', price: '$1.99', desc: 'Đổi màu hào quang và đao quang của nhân vật.' },
    aura_gold: { name: 'Hào Quang Hoàng Kim', price: '$1.99', desc: 'Đổi màu hào quang và đao quang của nhân vật.' },
    aura_void: { name: 'Hào Quang Hư Không', price: '$1.99', desc: 'Đổi màu hào quang và đao quang của nhân vật.' }
};

const MOCK_AD_SECONDS = 3;

// Resolves true when the reward should be granted. onTick(secondsLeft) lets the UI show a countdown.
export function showRewardedAd(onTick = () => {}) {
    if (window.RiftAds && typeof window.RiftAds.showRewarded === 'function') {
        return Promise.resolve(window.RiftAds.showRewarded()).then(Boolean).catch(() => false);
    }
    return new Promise(resolve => {
        let left = MOCK_AD_SECONDS;
        onTick(left);
        const timer = setInterval(() => {
            left--;
            onTick(left);
            if (left <= 0) {
                clearInterval(timer);
                resolve(true);
            }
        }, 1000);
    });
}

// Resolves true when the purchase succeeded. Browser mock always succeeds (no real payment).
export function purchaseProduct(productId) {
    if (!PRODUCTS[productId]) return Promise.resolve(false);
    if (window.RiftIAP && typeof window.RiftIAP.purchase === 'function') {
        return Promise.resolve(window.RiftIAP.purchase(productId)).then(Boolean).catch(() => false);
    }
    return Promise.resolve(true);
}
