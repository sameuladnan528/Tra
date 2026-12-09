"use client";

import { useEffect, useState } from "react";
import { Download, Smartphone, X, Wifi, WifiOff, Share2 } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export default function PwaInstaller() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showBanner, setShowBanner]         = useState(false);
  const [isInstalled, setIsInstalled]       = useState(false);
  const [isOnline, setIsOnline]             = useState(true);
  const [showOffline, setShowOffline]       = useState(false);
  const [isIOS, setIsIOS]                   = useState(false);
  const [showIOSGuide, setShowIOSGuide]     = useState(false);

  useEffect(() => {
    // Register service worker
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(console.error);
    }

    // Detect installed state
    if (window.matchMedia("(display-mode: standalone)").matches) {
      setIsInstalled(true);
    }

    // iOS detection
    const isApple = /iPhone|iPad|iPod/.test(navigator.userAgent) && !(window as unknown as { MSStream?: unknown }).MSStream;
    setIsIOS(isApple);

    // Listen for install prompt
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      // Show banner after 5 seconds of using the app
      const dismissed = localStorage.getItem("edgefx-install-dismissed");
      if (!dismissed) {
        setTimeout(() => setShowBanner(true), 5000);
      }
    };
    window.addEventListener("beforeinstallprompt", handler);

    // Online/offline status
    const goOnline  = () => { setIsOnline(true);  setShowOffline(false); };
    const goOffline = () => { setIsOnline(false); setShowOffline(true);  };
    setIsOnline(navigator.onLine);
    window.addEventListener("online",  goOnline);
    window.addEventListener("offline", goOffline);

    // App installed event
    const installed = () => { setIsInstalled(true); setShowBanner(false); };
    window.addEventListener("appinstalled", installed);

    return () => {
      window.removeEventListener("beforeinstallprompt", handler);
      window.removeEventListener("online",  goOnline);
      window.removeEventListener("offline", goOffline);
      window.removeEventListener("appinstalled", installed);
    };
  }, []);

  async function handleInstall() {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") {
      setShowBanner(false);
      setIsInstalled(true);
    }
    setDeferredPrompt(null);
  }

  function dismissBanner() {
    setShowBanner(false);
    localStorage.setItem("edgefx-install-dismissed", "1");
  }

  function handleIOSInstall() {
    setShowBanner(false);
    setShowIOSGuide(true);
  }

  if (isInstalled && !showOffline) return null;

  return <>
    {/* Offline notification */}
    {showOffline && (
      <div className="pwa-offline-bar">
        <WifiOff size={14}/>
        <span>আপনি অফলাইনে আছেন — কিছু ফিচার কাজ নাও করতে পারে</span>
        <button onClick={() => setShowOffline(false)}><X size={14}/></button>
      </div>
    )}

    {/* Install banner */}
    {showBanner && !isInstalled && (
      <div className="pwa-install-banner">
        <div className="pwa-install-icon">
          <Smartphone size={22}/>
        </div>
        <div className="pwa-install-content">
          <h3>📱 ফোনে Install করুন</h3>
          <p>EdgeFX মোবাইল অ্যাপের মতো ব্যবহার করুন — ফুলস্ক্রিন, ফাস্ট, অফলাইন সাপোর্ট</p>
        </div>
        <div className="pwa-install-actions">
          {isIOS ? (
            <button className="primary-button pwa-install-btn" onClick={handleIOSInstall}>
              <Share2 size={14}/>কীভাবে করব?
            </button>
          ) : deferredPrompt ? (
            <button className="primary-button pwa-install-btn" onClick={() => void handleInstall()}>
              <Download size={14}/>Install করুন
            </button>
          ) : (
            <button className="primary-button pwa-install-btn" onClick={handleIOSInstall}>
              <Download size={14}/>Install গাইড
            </button>
          )}
          <button className="pwa-dismiss" onClick={dismissBanner} aria-label="বাদ দিন"><X size={16}/></button>
        </div>
      </div>
    )}

    {/* iOS install guide modal */}
    {showIOSGuide && (
      <div className="pwa-ios-backdrop" onClick={() => setShowIOSGuide(false)}>
        <div className="pwa-ios-guide" onClick={e => e.stopPropagation()}>
          <button className="pwa-ios-close" onClick={() => setShowIOSGuide(false)}><X size={18}/></button>
          <div className="pwa-ios-header">
            <Smartphone size={28}/>
            <h2>ফোনে অ্যাপ হিসেবে Install করুন</h2>
          </div>

          {isIOS ? (
            <div className="pwa-ios-steps">
              <div className="pwa-step">
                <span className="pwa-step-num">১</span>
                <div>
                  <strong>Safari-তে শেয়ার বাটন চাপুন</strong>
                  <p>স্ক্রিনের নিচে <Share2 size={12}/> (Share) আইকনে ট্যাপ করুন</p>
                </div>
              </div>
              <div className="pwa-step">
                <span className="pwa-step-num">২</span>
                <div>
                  <strong>"Add to Home Screen" বেছে নিন</strong>
                  <p>নিচে স্ক্রল করে <span className="pwa-inline-icon">+</span> Add to Home Screen অপশন খুঁজুন</p>
                </div>
              </div>
              <div className="pwa-step">
                <span className="pwa-step-num">৩</span>
                <div>
                  <strong>"Add" ট্যাপ করুন</strong>
                  <p>EdgeFX আইকন হোম স্ক্রিনে যোগ হবে — ব্রাউজার ছাড়াই খুলবে!</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="pwa-ios-steps">
              <div className="pwa-step">
                <span className="pwa-step-num">১</span>
                <div>
                  <strong>Chrome মেনু খুলুন</strong>
                  <p>ওপরে ডানদিকে <strong>⋮</strong> (তিন বিন্দু) চাপুন</p>
                </div>
              </div>
              <div className="pwa-step">
                <span className="pwa-step-num">২</span>
                <div>
                  <strong>"Install app" বা "Add to Home screen" চাপুন</strong>
                  <p>মেনু তে এই অপশনটি পাবেন</p>
                </div>
              </div>
              <div className="pwa-step">
                <span className="pwa-step-num">৩</span>
                <div>
                  <strong>"Install" কনফার্ম করুন</strong>
                  <p>EdgeFX হোম স্ক্রিনে অ্যাপ হিসেবে যোগ হবে! 🎉</p>
                </div>
              </div>
            </div>
          )}

          <div className="pwa-features">
            <h4>অ্যাপে কী কী সুবিধা পাবেন</h4>
            <div className="pwa-feature-grid">
              <div><span>📊</span><strong>ফুলস্ক্রিন</strong><p>ব্রাউজার বার থাকবে না</p></div>
              <div><span>⚡</span><strong>দ্রুত লোড</strong><p>ক্যাশিং-এ দ্রুত চলবে</p></div>
              <div><span>📱</span><strong>হোম স্ক্রিন</strong><p>অ্যাপ আইকন থেকে খুলুন</p></div>
              <div><span>🔄</span><strong>অটো আপডেট</strong><p>সবসময় লেটেস্ট ভার্সন</p></div>
            </div>
          </div>

          <button className="primary-button full-width" onClick={() => setShowIOSGuide(false)}>বুঝেছি, ধন্যবাদ!</button>
        </div>
      </div>
    )}
  </>;
}
