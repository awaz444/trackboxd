"use client"

import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { Music } from 'lucide-react';
import Footer from '@/components/Footer';
import AuthModal from '@/components/AuthModal';
import Image from "next/image";
import { useAuth } from '@/contexts/AuthContext';

type AuthMode = 'login' | 'signup' | 'forgot-password' | 'update-password';

// `useSearchParams` opts its component out of prerendering. Isolating it here,
// behind its own Suspense boundary, keeps the rest of the landing page — the
// hero copy search engines rank us on — in the static HTML.
const AuthParamWatcher = ({
  onAuthParam,
}: {
  onAuthParam: (mode: AuthMode) => void;
}) => {
  const searchParams = useSearchParams();

  useEffect(() => {
    const authParam = searchParams.get('auth');
    if (authParam && ['login', 'signup', 'forgot-password', 'update-password'].includes(authParam)) {
      onAuthParam(authParam as AuthMode);
    }
  }, [searchParams, onAuthParam]);

  return null;
};

const LandingPage = ({ children, recoveringPassword }: {
  children?: React.ReactNode;
  recoveringPassword: boolean;
}) => {
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authMode, setAuthMode] = useState<AuthMode>('login');
  const router = useRouter();
  const { user, loading } = useAuth();

  const redirectHome = !loading && !!user && !recoveringPassword;

  useEffect(() => {
    if (redirectHome) {
      router.replace('/home');
    }
  }, [redirectHome, router]);

  const handleAuthParam = React.useCallback((mode: AuthMode) => {
    setAuthMode(mode);
    setShowAuthModal(true);
  }, []);

  // Only hide once the auth check has actually resolved. `loading` is true during
  // server rendering, so gating on it here would blank the page for crawlers.
  if (redirectHome) return null;

  return (
    <div className="min-h-screen bg-[#FFFBEb] flex flex-col relative">
      <Suspense fallback={null}>
        <AuthParamWatcher onAuthParam={handleAuthParam} />
      </Suspense>
      {/* Header with Auth buttons */}
      {/* <div className="absolute top-6 right-6 z-20 flex gap-3">
        <button
          className="text-sm text-[#6B6547] hover:text-[#5C5537] transition-colors"
          onClick={() => {
            setAuthMode('login');
            setShowAuthModal(true);
          }}
        >
          Sign In
        </button>
        <button
          className="text-sm bg-[#5C5537] text-white px-3 py-1 rounded hover:bg-[#3E3725] transition-colors"
          onClick={() => {
            setAuthMode('signup');
            setShowAuthModal(true);
          }}
        >
          Sign Up
        </button>
      </div> */}

      {/* Main Content */}
      <main className="flex-1 flex flex-col items-center justify-center px-6 py-12 relative z-10">
        {/* Logo Section - Updated to center logo above text */}
        <div className="flex flex-col items-center mb-2">
          <div className="relative w-32 h-32 mb-6">
            <Image
              src="/logo.svg"
              alt="Trackboxd Logo"
              layout="fill"
              objectFit="contain"
            />
          </div>

          <div className="text-5xl md:text-6xl font-bold text-[#5C5537] mb-3" aria-hidden="true">
            Trackboxd
          </div>

          <div className="text-center">
            <h1 className="text-lg md:text-xl font-medium text-[#5C5537] mb-1">
              The Letterboxd for Tracks
            </h1>
            <p className="text-base text-[#6B6547] mb-10 max-w-md">
              Rate songs, comment on any moment in a song, build your listening diary.
            </p>

            <div className="h-px w-48 bg-[#5C5537]/20 mx-auto mb-10"></div>
          </div>
        </div>

        {/* Get Started Button */}
        <div className="animate-fade-in-up mb-12">
          <button
            className="text-lg text-[#5C5537] hover:text-[#3E3725] transition-colors font-medium px-6 py-3 rounded-md hover:bg-[#5C5537]/5"
            onClick={() => {
              // Most people pressing this are new: open on sign-up, not sign-in.
              setAuthMode('signup');
              setShowAuthModal(true);
            }}
          >
            Begin Your Journey →
          </button>
        </div>

        {/* Live activity (server-rendered, passed in from the page) */}
        {children}

        {/* SEO Features Section */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl mx-auto px-4 pb-6 animate-fade-in-up" style={{ animationDelay: '0.5s' }}>
          <article className="text-center space-y-2">
            <h2 className="text-sm font-bold text-[#5C5537] uppercase tracking-wide">Track Reviews</h2>
            <p className="text-xs text-[#6B6547] leading-relaxed">
              Share your thoughts on the latest albums and singles. Expressive ratings, detailed critiques, or just a simple vibe check. Build your music profile with every list.
            </p>
          </article>

          <article className="text-center space-y-2">
            <h2 className="text-sm font-bold text-[#5C5537] uppercase tracking-wide">Timestamped Comments</h2>
            <p className="text-xs text-[#6B6547] leading-relaxed">
              Pin a comment to any moment in a song: the 0:43 bass drop, the key change, the line that gets you. Everyone who opens the track sees it right there.
            </p>
          </article>

          <article className="text-center space-y-2">
            <h2 className="text-sm font-bold text-[#5C5537] uppercase tracking-wide">Social Discovery</h2>
            <p className="text-xs text-[#6B6547] leading-relaxed">
              Follow friends and tastemakers. See what they&apos;re listening to, liking, and reviewing in real-time. Discover your next obsession through your community.
            </p>
          </article>
        </section>
      </main>

      {/* Auth Modal */}
      <AuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        defaultMode={authMode}
      />

      {/* Animation Styles */}
      <style jsx>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes fadeInUp {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-fade-in {
          animation: fadeIn 1s ease-out forwards;
        }
        .animate-fade-in-up {
          animation: fadeInUp 0.8s ease-out forwards;
          animation-delay: 0.3s;
        }
      `}</style>
    </div>
  );
};

export default LandingPage;