import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { GoogleLogin } from "@react-oauth/google";
import { Building2, Check, ChevronLeft, Eye, EyeOff, Loader2, Search } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { trackEvent } from "../utils/analytics";

const COLORS = {
  blue: "#2E58EC",
  navy: "#0A1628",
  white: "#FFFFFF",
  bg: "#FFFFFF",
  border: "#E5E7EB",
  grey: "#6B7280",
  error: "#DC2626",
  success: "#16A34A",
};

const API = import.meta.env.VITE_API_URL;

export const BG_IMAGES = [
  "https://images.unsplash.com/photo-1497366811353-6870744d04b2?w=400&q=80",
  "https://images.unsplash.com/photo-1556761175-4b46a572b786?w=400&q=80",
  "https://images.unsplash.com/photo-1524758631624-e2822e304c36?w=400&q=80",
  "https://images.unsplash.com/photo-1497366754035-f200968a6e72?w=400&q=80",
  "https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=400&q=80",
  "https://images.unsplash.com/photo-1504384308090-c894fdcc538d?w=400&q=80",
  "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=400&q=80",
  "https://images.unsplash.com/photo-1542744094-3a31f272c490?w=400&q=80",
  "https://images.unsplash.com/photo-1497366216548-37526070297c?w=400&q=80",
  "https://images.unsplash.com/photo-1517502884422-41eaead166d4?w=400&q=80",
  "https://images.unsplash.com/photo-1560472354-b33ff0c44a43?w=400&q=80",
  "https://images.unsplash.com/photo-1568992687947-868a62a9f521?w=400&q=80",
];

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export default function AuthPage({ mode = "login" }) {
  const navigate = useNavigate();
  // Set when a signed-out person opened a signed-in page (an email's "View
  // message" button): they go back there once they're in. See PrivateRoute.
  // `?next=` is the same thing after a full page load (an ended session).
  const location = useLocation();
  const cameFrom = location.state?.from || new URLSearchParams(location.search).get("next");
  // Only a path on this site: no "//host" or "/\host" tricks.
  const returnTo =
    typeof cameFrom === "string" && /^\/(?![/\\])[^\t\r\n]*$/.test(cameFrom) ? cameFrom : "";
  const { user, loading, updateUser } = useAuth();
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== "undefined" && window.innerWidth < 640
  );
  const [step, setStep] = useState("role");
  // Came from "List your space": they are a host, so sign-up starts on that
  // choice and the page they land on afterwards is the create-space form.
  const wantsToList = returnTo === "/create-space";
  const [role, setRole] = useState(wantsToList ? "host" : null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [confirmPasswordError, setConfirmPasswordError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [firstNameError, setFirstNameError] = useState("");
  const [emailError, setEmailError] = useState("");
  const [newsletterOptIn, setNewsletterOptIn] = useState(false);
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [termsError, setTermsError] = useState("");
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [otpError, setOtpError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [resendTimer, setResendTimer] = useState(30);
  // Tracks whether this OTP verification is completing a brand-new signup
  // (vs. an existing user logging back in) — a new host needs to land
  // straight in Create a Space, not the dashboard; an existing host logging
  // in normally still goes to their dashboard as before.
  const [isNewAccount, setIsNewAccount] = useState(false);
  const [justSignedUpAsHost, setJustSignedUpAsHost] = useState(false);
  const otpRefs = useRef([]);

  // Already signed in: don't ask again. Checked once, so it never competes
  // with the redirect after signing in on this page.
  const checkedSignedIn = useRef(false);
  useEffect(() => {
    if (loading || checkedSignedIn.current) return;
    checkedSignedIn.current = true;
    if (user) {
      navigate(returnTo || (user.isHost ? "/dashboard" : "/customer/dashboard"), { replace: true });
    }
  }, [loading, user, returnTo, navigate]);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 640);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    if (step === "otp") {
      otpRefs.current[0]?.focus();
    }
  }, [step]);

  useEffect(() => {
    if (step === "otp" && resendTimer > 0) {
      const t = window.setTimeout(() => setResendTimer((r) => r - 1), 1000);
      return () => window.clearTimeout(t);
    }
  }, [resendTimer, step]);

  const handleContinue = async () => {
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setEmailError("Please enter a valid email address");
      return;
    }
    setEmailError("");
    setIsLoading(true);

    try {
      const checkRes = await fetch(`${API}/auth/resend-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      if (checkRes.ok) {
        setIsNewAccount(false);
        setStep("otp");
        setResendTimer(30);
      } else {
        // No account for this email yet -- collect a first name before
        // creating one, instead of silently signing up with no name (which
        // used to make the public display name fall back to the email
        // prefix, e.g. "urbanmusesalon" from urbanmusesalon@gmail.com).
        setStep("name");
      }
    } catch (err) {
      setEmailError("Network error. Please check your connection.");
    } finally {
      setIsLoading(false);
    }
  };

  // Completes the signup handleContinue deferred to the "name" step -- same
  // random-password auto-signup this flow always used, just now with a
  // real name attached.
  const handleNameContinue = async () => {
    if (!role) {
      setFirstNameError("Please choose whether you want to find or list a space");
      return;
    }
    if (!firstName.trim()) {
      setFirstNameError("Please enter your first name");
      return;
    }
    if (!agreedToTerms) {
      setTermsError("Please agree to the Terms & Conditions to continue");
      return;
    }
    setFirstNameError("");
    setTermsError("");
    setIsLoading(true);

    try {
      const signupRes = await fetch(`${API}/auth/signup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password: `Vc_${Math.random().toString(36).slice(2)}!A1`,
          firstName: firstName.trim(),
          isHost: role === "host",
          newsletterOptIn,
        }),
      });
      const signupData = await signupRes.json();

      if (!signupRes.ok && signupRes.status !== 409) {
        setFirstNameError(signupData.error || "Something went wrong");
        setIsLoading(false);
        return;
      }

      await fetch(`${API}/auth/resend-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      setIsNewAccount(true);
      setStep("otp");
      setResendTimer(30);
    } catch (err) {
      setFirstNameError("Network error. Please check your connection.");
    } finally {
      setIsLoading(false);
    }
  };

  // Shared by both the OTP-verify success path and the direct password-login
  // success path -- stores tokens, promotes the account to host if needed,
  // and navigates to the right landing page.
  const completeLogin = async (data) => {
    if (isNewAccount) trackEvent("sign_up", { method: "email" });
    let resolvedUser = data.user;
    localStorage.setItem("vencome_token", data.token);
    localStorage.setItem("vencome_refresh", data.refreshToken);
    localStorage.setItem("vencome_user", JSON.stringify(resolvedUser));
    localStorage.setItem("vencome_login_time", Date.now().toString());
    localStorage.setItem("token", data.token);
    localStorage.setItem("refreshToken", data.refreshToken);
    localStorage.setItem("user", JSON.stringify(resolvedUser));

    if (role === "host" && !resolvedUser.isHost) {
      const roleRes = await fetch(`${API}/auth/update-role`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${data.token}`,
        },
        body: JSON.stringify({ isHost: true }),
      });

      if (roleRes.ok) {
        resolvedUser = { ...resolvedUser, isHost: true };
        localStorage.setItem("vencome_user", JSON.stringify(resolvedUser));
        localStorage.setItem("user", JSON.stringify(resolvedUser));
      }
    }

    updateUser(resolvedUser);
    setFirstName(resolvedUser.firstName || email.split("@")[0]);
    setStep("success");
    const userIsHost = resolvedUser?.isHost === true || role === "host";
    const goStraightToCreateSpace = isNewAccount && userIsHost;
    setJustSignedUpAsHost(goStraightToCreateSpace);

    window.setTimeout(() => {
      if (goStraightToCreateSpace) {
        navigate("/create-space", { replace: true });
      } else if (returnTo) {
        navigate(returnTo, { replace: true });
      } else if (userIsHost) {
        navigate("/dashboard", { replace: true });
      } else {
        navigate("/customer/dashboard", { replace: true });
      }
    }, 1500);
  };

  const handlePasswordLogin = async () => {
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setEmailError("Please enter a valid email address");
      return;
    }
    setEmailError("");
    setPasswordError("");
    setIsLoading(true);

    try {
      const res = await fetch(`${API}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();

      if (!res.ok) {
        setPasswordError(data.error || "Invalid email or password");
        setIsLoading(false);
        return;
      }

      // Real password verified -- the server normally skips the OTP step and
      // returns tokens directly. requiresVerification is set on the
      // passwordless otp-flow path, and also here if the account's email was
      // never verified in the first place (signed up, never entered the OTP).
      if (data.requiresVerification) {
        setIsNewAccount(false);
        setStep("otp");
        setResendTimer(30);
        setIsLoading(false);
        return;
      }

      setIsNewAccount(false);
      await completeLogin(data);
    } catch (err) {
      setPasswordError("Network error. Please check your connection.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignupSubmit = async () => {
    setEmailError("");
    setFirstNameError("");
    setPasswordError("");
    setConfirmPasswordError("");

    if (!role) {
      setEmailError("Please select an account type");
      return;
    }
    if (!firstName.trim()) {
      setFirstNameError("Please enter your first name");
      return;
    }
    if (!email || !isValidEmail(email)) {
      setEmailError("Please enter a valid email address");
      return;
    }
    if (!password || password.length < 8) {
      setPasswordError("Password must be at least 8 characters");
      return;
    }
    if (password !== confirmPassword) {
      setConfirmPasswordError("Passwords do not match");
      return;
    }
    if (!agreedToTerms) {
      setTermsError("Please agree to the Terms & Conditions to continue");
      return;
    }
    setTermsError("");
    setIsLoading(true);

    try {
      const res = await fetch(`${API}/auth/signup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          firstName: firstName.trim(),
          isHost: role === "host",
          newsletterOptIn,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setEmailError(data.error || "Something went wrong");
        setIsLoading(false);
        return;
      }

      setIsNewAccount(true);
      setStep("otp");
      setResendTimer(30);
    } catch (err) {
      setEmailError("Network error. Please check your connection.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    const code = otp.join("");
    if (code.length < 6) return;
    setIsLoading(true);
    setOtpError("");

    try {
      const res = await fetch(`${API}/auth/verify-login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, otp: code }),
      });
      const data = await res.json();

      if (!res.ok) {
        setOtpError(data.error || "Invalid or expired code");
        setOtp(["", "", "", "", "", ""]);
        otpRefs.current[0]?.focus();
        setIsLoading(false);
        return;
      }

      await completeLogin(data);
    } catch (err) {
      setOtpError("Network error. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleResend = async () => {
    setResendTimer(30);
    try {
      await fetch(`${API}/auth/resend-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
    } catch (err) {
      console.error("Resend failed", err);
    }
  };

  const title = mode === "signup" ? "Create your account" : "Log in or sign up";
  const googleButtonWidth = Math.min(
    400,
    Math.max(
      220,
      (typeof window !== "undefined" ? window.innerWidth : 1024) - (isMobile ? 88 : 128)
    )
  );
  const roleOptions =
    mode === "signup"
      ? [
          {
            id: "customer",
            Icon: Search,
            title: "I want to find spaces",
            desc: "Book commercial spaces for your business",
          },
          {
            id: "host",
            Icon: Building2,
            title: "I want to list spaces",
            desc: "Earn by renting out your commercial property",
          },
        ]
      : [
          {
            id: "customer",
            Icon: Search,
            title: "Find a Space",
            desc: "Book commercial spaces for your business",
          },
          {
            id: "host",
            Icon: Building2,
            title: "List a Space",
            desc: "Earn by renting out your commercial property",
          },
        ];

  // Find or list: asked when creating an account, never when logging in.
  const rolePicker = (
        <div
          style={{
            display: "flex",
            flexDirection: isMobile ? "column" : "row",
            gap: 12,
            marginBottom: 24,
          }}
        >
          {roleOptions.map((option) => {
            const RoleIcon = option.Icon;
            return (
            <button
              key={option.id}
              type="button"
              onClick={() => setRole(option.id)}
              style={{
                flex: 1,
                padding: "18px 12px",
                borderRadius: 14,
                border: "2px solid",
                borderColor: role === option.id ? COLORS.blue : COLORS.border,
                background: role === option.id ? "rgba(46,88,236,0.04)" : "white",
                cursor: "pointer",
                textAlign: "center",
                transition: "all 0.15s ease",
                fontFamily: "inherit",
              }}
            >
              <div style={{ display: "flex", justifyContent: "center", marginBottom: 8 }}>
                <RoleIcon size={24} color="#2E58EC" />
              </div>
              <div
                style={{
                  fontSize: 14,
                  fontWeight: 700,
                  color: COLORS.navy,
                  marginBottom: 4,
                }}
              >
                {option.title}
              </div>
              <div style={{ fontSize: 12, color: COLORS.grey, lineHeight: 1.4 }}>
                {option.desc}
              </div>
            </button>
            );
          })}
        </div>
  );

  return (
    <div style={{ minHeight: "100vh", position: "relative" }}>
      <div
        style={{
          position: "fixed",
          inset: 0,
          zIndex: 0,
          display: "grid",
          gridTemplateColumns: "repeat(4, 1fr)",
        }}
      >
        {BG_IMAGES.map((src) => (
          <img
            key={src}
            src={src}
            alt=""
            style={{ width: "100%", height: "33vh", objectFit: "cover" }}
          />
        ))}
      </div>

      <div
        style={{
          position: "fixed",
          inset: 0,
          background: "rgba(0,0,0,0.35)",
          zIndex: 1,
        }}
      />

      <div
        style={{
          position: "relative",
          zIndex: 10,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          minHeight: "100vh",
          padding: 16,
        }}
      >
        <div
          style={{
            background: "white",
            borderRadius: isMobile ? 18 : 20,
            width: "100%",
            maxWidth: 480,
            padding: isMobile ? 24 : 40,
            boxShadow: "0 24px 64px rgba(0,0,0,0.2)",
            position: "relative",
            overflow: "hidden",
          }}
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={step}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.2 }}
            >
              {step === "role" ? (
                <div>
                  <img
                    src="/logo-blue.png"
                    alt="VenCome"
                    style={{ height: 36, margin: "0 auto 24px", display: "block" }}
                  />
                  <div
                    style={{
                      fontSize: 22,
                      fontWeight: 700,
                      color: COLORS.navy,
                      textAlign: "center",
                      marginBottom: 6,
                    }}
                  >
                    {title}
                  </div>
                  <div
                    style={{
                      fontSize: 14,
                      color: COLORS.grey,
                      textAlign: "center",
                      marginBottom: 28,
                    }}
                  >
                    Welcome to VenCome
                  </div>

                  {mode === "signup" ? rolePicker : null}

                  <div style={{ marginBottom: 16 }}>
                    <input
                      type="email"
                      placeholder="Email address"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      style={{
                        width: "100%",
                        height: 52,
                        border: "1.5px solid",
                        borderColor: emailError ? COLORS.error : COLORS.border,
                        borderRadius: 10,
                        padding: "0 16px",
                        fontSize: 15,
                        color: COLORS.navy,
                        outline: "none",
                        boxSizing: "border-box",
                        fontFamily: "inherit",
                      }}
                      onFocus={(e) => (e.target.style.borderColor = COLORS.blue)}
                      onBlur={(e) =>
                        (e.target.style.borderColor = emailError ? COLORS.error : COLORS.border)
                      }
                    />
                    {emailError ? (
                      <p style={{ fontSize: 12, color: COLORS.error, marginTop: 6 }}>
                        {emailError}
                      </p>
                    ) : null}
                  </div>

                  {mode !== "signup" ? (
                    <div style={{ marginBottom: 16 }}>
                      <div style={{ position: "relative" }}>
                        <input
                          type={showPassword ? "text" : "password"}
                          placeholder="Password (optional — leave blank to use a code)"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          style={{
                            width: "100%",
                            height: 52,
                            border: "1.5px solid",
                            borderColor: passwordError ? COLORS.error : COLORS.border,
                            borderRadius: 10,
                            padding: "0 44px 0 16px",
                            fontSize: 15,
                            color: COLORS.navy,
                            outline: "none",
                            boxSizing: "border-box",
                            fontFamily: "inherit",
                          }}
                          onFocus={(e) => (e.target.style.borderColor = COLORS.blue)}
                          onBlur={(e) =>
                            (e.target.style.borderColor = passwordError ? COLORS.error : COLORS.border)
                          }
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={showPassword ? "Hide password" : "Show password"}
                          style={{
                            position: "absolute",
                            right: 14,
                            top: "50%",
                            transform: "translateY(-50%)",
                            background: "none",
                            border: "none",
                            padding: 0,
                            cursor: "pointer",
                            color: COLORS.grey,
                            display: "flex",
                          }}
                        >
                          {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>
                      </div>
                      {passwordError ? (
                        <p style={{ fontSize: 12, color: COLORS.error, marginTop: 6 }}>
                          {passwordError}
                        </p>
                      ) : null}
                      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8 }}>
                        <Link
                          to="/forgot-password"
                          style={{ fontSize: 12, color: COLORS.grey, textDecoration: "none" }}
                        >
                          Forgot password?
                        </Link>
                        <button
                          type="button"
                          onClick={() => {
                            setPassword("");
                            setPasswordError("");
                            handleContinue();
                          }}
                          style={{
                            fontSize: 12,
                            color: COLORS.blue,
                            background: "none",
                            border: "none",
                            padding: 0,
                            cursor: "pointer",
                            fontFamily: "inherit",
                            fontWeight: 600,
                          }}
                        >
                          Log in with OTP instead
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div style={{ marginBottom: 16 }}>
                        <input
                          type="text"
                          placeholder="First name"
                          value={firstName}
                          onChange={(e) => {
                            setFirstName(e.target.value);
                            setFirstNameError("");
                          }}
                          style={{
                            width: "100%",
                            height: 52,
                            border: "1.5px solid",
                            borderColor: firstNameError ? COLORS.error : COLORS.border,
                            borderRadius: 10,
                            padding: "0 16px",
                            fontSize: 15,
                            color: COLORS.navy,
                            outline: "none",
                            boxSizing: "border-box",
                            fontFamily: "inherit",
                          }}
                          onFocus={(e) => (e.target.style.borderColor = COLORS.blue)}
                          onBlur={(e) =>
                            (e.target.style.borderColor = firstNameError ? COLORS.error : COLORS.border)
                          }
                        />
                        {firstNameError ? (
                          <p style={{ fontSize: 12, color: COLORS.error, marginTop: 6 }}>
                            {firstNameError}
                          </p>
                        ) : (
                          <p style={{ fontSize: 12, color: COLORS.grey, marginTop: 6 }}>
                            This is what guests and hosts will see on VenCome
                          </p>
                        )}
                      </div>

                      <div style={{ marginBottom: 16 }}>
                        <div style={{ position: "relative" }}>
                          <input
                            type={showPassword ? "text" : "password"}
                            placeholder="Create a password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            style={{
                              width: "100%",
                              height: 52,
                              border: "1.5px solid",
                              borderColor: passwordError ? COLORS.error : COLORS.border,
                              borderRadius: 10,
                              padding: "0 44px 0 16px",
                              fontSize: 15,
                              color: COLORS.navy,
                              outline: "none",
                              boxSizing: "border-box",
                              fontFamily: "inherit",
                            }}
                            onFocus={(e) => (e.target.style.borderColor = COLORS.blue)}
                            onBlur={(e) =>
                              (e.target.style.borderColor = passwordError ? COLORS.error : COLORS.border)
                            }
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((v) => !v)}
                            aria-label={showPassword ? "Hide password" : "Show password"}
                            style={{
                              position: "absolute",
                              right: 14,
                              top: "50%",
                              transform: "translateY(-50%)",
                              background: "none",
                              border: "none",
                              padding: 0,
                              cursor: "pointer",
                              color: COLORS.grey,
                              display: "flex",
                            }}
                          >
                            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                          </button>
                        </div>
                        {passwordError ? (
                          <p style={{ fontSize: 12, color: COLORS.error, marginTop: 6 }}>
                            {passwordError}
                          </p>
                        ) : (
                          <p style={{ fontSize: 12, color: COLORS.grey, marginTop: 6 }}>
                            At least 8 characters
                          </p>
                        )}
                      </div>

                      <div style={{ marginBottom: 16 }}>
                        <div style={{ position: "relative" }}>
                          <input
                            type={showConfirmPassword ? "text" : "password"}
                            placeholder="Confirm password"
                            value={confirmPassword}
                            onChange={(e) => {
                              setConfirmPassword(e.target.value);
                              setConfirmPasswordError("");
                            }}
                            style={{
                              width: "100%",
                              height: 52,
                              border: "1.5px solid",
                              borderColor: confirmPasswordError ? COLORS.error : COLORS.border,
                              borderRadius: 10,
                              padding: "0 44px 0 16px",
                              fontSize: 15,
                              color: COLORS.navy,
                              outline: "none",
                              boxSizing: "border-box",
                              fontFamily: "inherit",
                            }}
                            onFocus={(e) => (e.target.style.borderColor = COLORS.blue)}
                            onBlur={(e) =>
                              (e.target.style.borderColor = confirmPasswordError ? COLORS.error : COLORS.border)
                            }
                          />
                          <button
                            type="button"
                            onClick={() => setShowConfirmPassword((v) => !v)}
                            aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                            style={{
                              position: "absolute",
                              right: 14,
                              top: "50%",
                              transform: "translateY(-50%)",
                              background: "none",
                              border: "none",
                              padding: 0,
                              cursor: "pointer",
                              color: COLORS.grey,
                              display: "flex",
                            }}
                          >
                            {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                          </button>
                        </div>
                        {confirmPasswordError ? (
                          <p style={{ fontSize: 12, color: COLORS.error, marginTop: 6 }}>
                            {confirmPasswordError}
                          </p>
                        ) : null}
                      </div>
                    </>
                  )}

                  <label
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      gap: 10,
                      marginBottom: 20,
                      cursor: "pointer",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={newsletterOptIn}
                      onChange={(e) => setNewsletterOptIn(e.target.checked)}
                      style={{
                        width: 16,
                        height: 16,
                        marginTop: 2,
                        flexShrink: 0,
                        accentColor: COLORS.blue,
                        cursor: "pointer",
                      }}
                    />
                    <span style={{ fontSize: 13, color: COLORS.grey, lineHeight: 1.5 }}>
                      Send me occasional updates about new spaces and offers. You
                      can unsubscribe anytime.
                    </span>
                  </label>

                  {mode === "signup" ? (
                    <>
                      <label
                        style={{
                          display: "flex",
                          alignItems: "flex-start",
                          gap: 10,
                          marginBottom: 8,
                          cursor: "pointer",
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={agreedToTerms}
                          onChange={(e) => {
                            setAgreedToTerms(e.target.checked);
                            if (e.target.checked) setTermsError("");
                          }}
                          style={{
                            width: 16,
                            height: 16,
                            marginTop: 2,
                            flexShrink: 0,
                            accentColor: COLORS.blue,
                            cursor: "pointer",
                          }}
                        />
                        <span style={{ fontSize: 13, color: COLORS.grey, lineHeight: 1.5 }}>
                          I agree to VenCome's{" "}
                          <Link to="/terms-and-conditions" target="_blank" style={{ color: COLORS.blue, textDecoration: "none" }}>
                            Terms & Conditions
                          </Link>{" "}
                          and{" "}
                          <Link to="/privacy" target="_blank" style={{ color: COLORS.blue, textDecoration: "none" }}>
                            Privacy Policy
                          </Link>
                        </span>
                      </label>
                      {termsError ? (
                        <p style={{ fontSize: 12, color: COLORS.error, marginTop: 0, marginBottom: 12 }}>
                          {termsError}
                        </p>
                      ) : null}
                    </>
                  ) : null}

                  <button
                    type="button"
                    onClick={() => {
                      if (mode === "signup") return handleSignupSubmit();
                      if (password) return handlePasswordLogin();
                      return handleContinue();
                    }}
                    disabled={isLoading}
                    style={{
                      width: "100%",
                      height: 52,
                      background: COLORS.blue,
                      color: "white",
                      border: "none",
                      borderRadius: 10,
                      fontSize: 16,
                      fontWeight: 700,
                      cursor: isLoading ? "not-allowed" : "pointer",
                      opacity: isLoading ? 0.7 : 1,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 8,
                      marginBottom: 20,
                      fontFamily: "inherit",
                    }}
                  >
                    {isLoading ? (
                      <motion.div
                        animate={{ rotate: 360 }}
                        transition={{ repeat: Infinity, duration: 0.8, ease: "linear" }}
                        style={{ display: "flex" }}
                      >
                        <Loader2 size={20} />
                      </motion.div>
                    ) : mode === "signup" ? (
                      "Create Account"
                    ) : (
                      "Continue"
                    )}
                  </button>

                  <p
                    style={{
                      fontSize: 13,
                      color: COLORS.grey,
                      textAlign: "center",
                      marginBottom: 20,
                    }}
                  >
                    {mode === "signup" ? (
                      <>
                        Already have an account?{" "}
                        <Link to="/login" state={returnTo ? { from: returnTo } : undefined} style={{ color: COLORS.blue, fontWeight: 700, textDecoration: "none" }}>
                          Log in
                        </Link>
                      </>
                    ) : (
                      <>
                        Don't have an account?{" "}
                        <Link to="/signup" state={returnTo ? { from: returnTo } : undefined} style={{ color: COLORS.blue, fontWeight: 700, textDecoration: "none" }}>
                          Sign up
                        </Link>
                      </>
                    )}
                  </p>

                  <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
                    <div style={{ flex: 1, height: 1, background: COLORS.border }} />
                    <span style={{ fontSize: 13, color: COLORS.grey }}>or</span>
                    <div style={{ flex: 1, height: 1, background: COLORS.border }} />
                  </div>

                  <div style={{ marginBottom: 10 }}>
                    <div
                      style={{
                        width: "100%",
                        display: "flex",
                        justifyContent: "center",
                        overflow: "hidden",
                        borderRadius: 10,
                        position: "relative",
                      }}
                    >
                      {mode === "signup" && !agreedToTerms ? (
                        <div
                          onClick={() => setTermsError("Please agree to the Terms & Conditions to continue")}
                          style={{ position: "absolute", inset: 0, zIndex: 1, cursor: "pointer" }}
                        />
                      ) : null}
                      <GoogleLogin
                        onSuccess={async (credentialResponse) => {
                          if (mode === "signup" && !agreedToTerms) {
                            setTermsError("Please agree to the Terms & Conditions to continue");
                            return;
                          }
                          setIsLoading(true);
                          setEmailError("");
                          try {
                            // Decode the JWT payload to extract user info
                            const base64Url =
                              credentialResponse.credential.split(".")[1];
                            const base64 = base64Url
                              .replace(/-/g, "+")
                              .replace(/_/g, "/");
                            const payload = JSON.parse(window.atob(base64));

                            const res = await fetch(`${API}/auth/google`, {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                token: credentialResponse.credential,
                                email: payload.email,
                                firstName: payload.given_name,
                                lastName: payload.family_name,
                                picture: payload.picture,
                                googleId: payload.sub,
                                role,
                                isHost: role === "host",
                                newsletterOptIn,
                              }),
                            });
                            const data = await res.json();

                            if (!res.ok) {
                              setEmailError(data.error || "Google sign in failed");
                              setIsLoading(false);
                              return;
                            }

                            let resolvedUser = data.user;
                            localStorage.setItem("vencome_token", data.token);
                            localStorage.setItem("vencome_refresh", data.refreshToken);
                            localStorage.setItem("vencome_user", JSON.stringify(resolvedUser));
                            localStorage.setItem("vencome_login_time", Date.now().toString());
                            localStorage.setItem("token", data.token);
                            localStorage.setItem("refreshToken", data.refreshToken);
                            localStorage.setItem("user", JSON.stringify(resolvedUser));

                            if (role === "host" && !resolvedUser.isHost) {
                              try {
                                await fetch(`${API}/auth/update-role`, {
                                  method: "POST",
                                  headers: {
                                    "Content-Type": "application/json",
                                    Authorization: `Bearer ${data.token}`,
                                  },
                                  body: JSON.stringify({ isHost: true }),
                                });
                                resolvedUser = { ...resolvedUser, isHost: true };
                                localStorage.setItem("vencome_user", JSON.stringify(resolvedUser));
                                localStorage.setItem("user", JSON.stringify(resolvedUser));
                              } catch (err) {
                                console.error("Role update failed", err);
                              }
                            }

                            if (data.isNewUser === true) trackEvent("sign_up", { method: "google" });
                            updateUser(resolvedUser);
                            setFirstName(resolvedUser.firstName || "");
                            setStep("success");
                            const userIsHost = resolvedUser?.isHost === true || role === "host";
                            const goStraightToCreateSpace = data.isNewUser === true && userIsHost;
                            setJustSignedUpAsHost(goStraightToCreateSpace);

                            window.setTimeout(() => {
                              if (goStraightToCreateSpace) {
                                navigate("/create-space", { replace: true });
                              } else if (returnTo) {
                                navigate(returnTo, { replace: true });
                              } else if (userIsHost) {
                                navigate("/dashboard", { replace: true });
                              } else {
                                navigate("/customer/dashboard", { replace: true });
                              }
                            }, 1500);
                          } catch (err) {
                            setEmailError("Google sign in failed. Try again.");
                          } finally {
                            setIsLoading(false);
                          }
                        }}
                        onError={() => setEmailError("Google sign in failed")}
                        useOneTap={false}
                        theme="outline"
                        size="large"
                        width={String(googleButtonWidth)}
                        text="continue_with"
                      />
                    </div>
                    {mode !== "signup" ? (
                      <p style={{ fontSize: 12, color: COLORS.grey, textAlign: "center", marginTop: 10 }}>
                        By continuing, you agree to VenCome's{" "}
                        <Link to="/terms-and-conditions" target="_blank" style={{ color: COLORS.blue, textDecoration: "none" }}>
                          Terms & Conditions
                        </Link>{" "}
                        and{" "}
                        <Link to="/privacy" target="_blank" style={{ color: COLORS.blue, textDecoration: "none" }}>
                          Privacy Policy
                        </Link>
                        .
                      </p>
                    ) : null}
                  </div>

                </div>
              ) : null}

              {step === "name" ? (
                <div>
                  <button
                    type="button"
                    onClick={() => {
                      setStep("role");
                      setFirstNameError("");
                    }}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      border: "none",
                      background: "none",
                      cursor: "pointer",
                      padding: 0,
                      fontFamily: "inherit",
                      color: COLORS.navy,
                      fontWeight: 600,
                      marginBottom: 18,
                    }}
                  >
                    <ChevronLeft size={18} />
                    Back
                  </button>

                  <div
                    style={{
                      fontSize: 22,
                      fontWeight: 700,
                      color: COLORS.navy,
                      textAlign: "center",
                      marginBottom: 8,
                    }}
                  >
                    What's your first name?
                  </div>
                  <div style={{ fontSize: 14, color: COLORS.grey, textAlign: "center", marginBottom: 24 }}>
                    This is what guests and hosts will see on VenCome
                  </div>

                  {rolePicker}
                  <div style={{ marginBottom: 16 }}>
                    <input
                      type="text"
                      autoFocus
                      placeholder="First name"
                      value={firstName}
                      onChange={(e) => {
                        setFirstName(e.target.value);
                        setFirstNameError("");
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleNameContinue();
                      }}
                      style={{
                        width: "100%",
                        height: 52,
                        border: "1.5px solid",
                        borderColor: firstNameError ? COLORS.error : COLORS.border,
                        borderRadius: 10,
                        padding: "0 16px",
                        fontSize: 15,
                        color: COLORS.navy,
                        outline: "none",
                        boxSizing: "border-box",
                        fontFamily: "inherit",
                      }}
                      onFocus={(e) => (e.target.style.borderColor = COLORS.blue)}
                      onBlur={(e) =>
                        (e.target.style.borderColor = firstNameError ? COLORS.error : COLORS.border)
                      }
                    />
                    {firstNameError ? (
                      <p style={{ fontSize: 12, color: COLORS.error, marginTop: 6 }}>
                        {firstNameError}
                      </p>
                    ) : null}
                  </div>

                  <label
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      gap: 10,
                      marginBottom: 8,
                      cursor: "pointer",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={agreedToTerms}
                      onChange={(e) => {
                        setAgreedToTerms(e.target.checked);
                        if (e.target.checked) setTermsError("");
                      }}
                      style={{
                        width: 16,
                        height: 16,
                        marginTop: 2,
                        flexShrink: 0,
                        accentColor: COLORS.blue,
                        cursor: "pointer",
                      }}
                    />
                    <span style={{ fontSize: 13, color: COLORS.grey, lineHeight: 1.5 }}>
                      I agree to VenCome's{" "}
                      <Link to="/terms-and-conditions" target="_blank" style={{ color: COLORS.blue, textDecoration: "none" }}>
                        Terms & Conditions
                      </Link>{" "}
                      and{" "}
                      <Link to="/privacy" target="_blank" style={{ color: COLORS.blue, textDecoration: "none" }}>
                        Privacy Policy
                      </Link>
                    </span>
                  </label>
                  {termsError ? (
                    <p style={{ fontSize: 12, color: COLORS.error, marginTop: 0, marginBottom: 12 }}>
                      {termsError}
                    </p>
                  ) : null}

                  <button
                    type="button"
                    onClick={handleNameContinue}
                    disabled={isLoading}
                    style={{
                      width: "100%",
                      height: 52,
                      background: COLORS.blue,
                      color: "white",
                      border: "none",
                      borderRadius: 10,
                      fontSize: 16,
                      fontWeight: 700,
                      cursor: isLoading ? "not-allowed" : "pointer",
                      opacity: isLoading ? 0.7 : 1,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 8,
                      fontFamily: "inherit",
                    }}
                  >
                    {isLoading ? (
                      <motion.div
                        animate={{ rotate: 360 }}
                        transition={{ repeat: Infinity, duration: 0.8, ease: "linear" }}
                        style={{ display: "flex" }}
                      >
                        <Loader2 size={20} />
                      </motion.div>
                    ) : (
                      "Continue"
                    )}
                  </button>
                </div>
              ) : null}

              {step === "otp" ? (
                <div>
                  <button
                    type="button"
                    onClick={() => {
                      setStep("role");
                      setOtpError("");
                      setOtp(["", "", "", "", "", ""]);
                    }}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      border: "none",
                      background: "none",
                      cursor: "pointer",
                      padding: 0,
                      fontFamily: "inherit",
                      color: COLORS.navy,
                      fontWeight: 600,
                      marginBottom: 18,
                    }}
                  >
                    <ChevronLeft size={18} />
                    Back
                  </button>

                  <div
                    style={{
                      fontSize: 22,
                      fontWeight: 700,
                      color: COLORS.navy,
                      textAlign: "center",
                      marginBottom: 8,
                    }}
                  >
                    Check your email
                  </div>
                  <div style={{ fontSize: 14, color: COLORS.grey, textAlign: "center" }}>
                    We sent a 6-digit code to
                  </div>
                  <div
                    style={{
                      fontSize: 12,
                      color: COLORS.grey,
                      textAlign: "center",
                      marginTop: 8,
                    }}
                  >
                    Can't find it? Check your junk or spam folder.
                  </div>
                  <div
                    style={{
                      fontSize: 14,
                      color: COLORS.navy,
                      fontWeight: 700,
                      textAlign: "center",
                      marginTop: 6,
                    }}
                  >
                    {email}
                  </div>

                  <div style={{ display: "flex", gap: 10, justifyContent: "center", margin: "24px 0" }}>
                    {Array.from({ length: 6 }).map((_, i) => (
                      <input
                        key={i}
                        ref={(el) => (otpRefs.current[i] = el)}
                        type="text"
                        maxLength={1}
                        value={otp[i]}
                        onChange={(e) => {
                          const val = e.target.value.replace(/[^0-9]/g, "");
                          const next = [...otp];
                          next[i] = val;
                          setOtp(next);
                          setOtpError("");
                          if (val && i < 5) otpRefs.current[i + 1]?.focus();
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Backspace" && !otp[i] && i > 0) {
                            otpRefs.current[i - 1]?.focus();
                          }
                        }}
                        onPaste={(e) => {
                          const paste = e.clipboardData.getData("text").replace(/[^0-9]/g, "").slice(0, 6);
                          const filled = paste.split("").concat(Array(6).fill("")).slice(0, 6);
                          setOtp(filled);
                          setOtpError("");
                          otpRefs.current[Math.min(paste.length, 5)]?.focus();
                        }}
                        style={{
                          width: 48,
                          height: 58,
                          borderRadius: 10,
                          border: "1.5px solid",
                          borderColor: otpError ? COLORS.error : otp[i] ? COLORS.blue : COLORS.border,
                          fontSize: 24,
                          fontWeight: 700,
                          textAlign: "center",
                          color: COLORS.navy,
                          outline: "none",
                          background: "white",
                          fontFamily: "inherit",
                        }}
                      />
                    ))}
                  </div>

                  {otpError ? (
                    <p style={{ fontSize: 13, color: COLORS.error, textAlign: "center", marginBottom: 16 }}>
                      {otpError}
                    </p>
                  ) : null}

                  <button
                    type="button"
                    onClick={handleVerifyOtp}
                    disabled={isLoading || otp.join("").length < 6}
                    style={{
                      width: "100%",
                      height: 52,
                      background: COLORS.blue,
                      color: "white",
                      border: "none",
                      borderRadius: 10,
                      fontSize: 16,
                      fontWeight: 700,
                      cursor: isLoading || otp.join("").length < 6 ? "not-allowed" : "pointer",
                      opacity: isLoading || otp.join("").length < 6 ? 0.7 : 1,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 8,
                      fontFamily: "inherit",
                    }}
                  >
                    {isLoading ? (
                      <motion.div
                        animate={{ rotate: 360 }}
                        transition={{ repeat: Infinity, duration: 0.8, ease: "linear" }}
                        style={{ display: "flex" }}
                      >
                        <Loader2 size={20} />
                      </motion.div>
                    ) : (
                      "Verify"
                    )}
                  </button>

                  <p style={{ fontSize: 13, color: COLORS.grey, textAlign: "center", marginTop: 16 }}>
                    Didn't receive it?{" "}
                    {resendTimer > 0 ? (
                      <span style={{ color: COLORS.grey }}>Resend in {resendTimer}s</span>
                    ) : (
                      <button
                        type="button"
                        onClick={handleResend}
                        style={{
                          color: COLORS.blue,
                          fontWeight: 600,
                          background: "none",
                          border: "none",
                          cursor: "pointer",
                          fontFamily: "inherit",
                        }}
                      >
                        Resend code
                      </button>
                    )}
                  </p>
                </div>
              ) : null}

              {step === "success" ? (
                <div>
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ type: "spring", stiffness: 300, damping: 20 }}
                    style={{
                      width: 72,
                      height: 72,
                      borderRadius: "50%",
                      background: COLORS.navy,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      margin: "0 auto 20px",
                    }}
                  >
                    <Check size={36} color="white" />
                  </motion.div>
                  <div style={{ fontSize: 24, fontWeight: 800, color: COLORS.navy, textAlign: "center" }}>
                    You're in!
                  </div>
                  <div style={{ fontSize: 15, color: COLORS.grey, textAlign: "center", marginTop: 6, marginBottom: 20 }}>
                    Welcome to VenCome{firstName ? `, ${firstName}` : ""}.
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      navigate(
                        justSignedUpAsHost ? "/create-space" : returnTo || (role === "host" ? "/dashboard" : "/search"),
                        { replace: true }
                      )
                    }
                    style={{
                      width: "100%",
                      height: 52,
                      background: COLORS.blue,
                      color: "white",
                      border: "none",
                      borderRadius: 10,
                      fontSize: 15,
                      fontWeight: 700,
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 8,
                      fontFamily: "inherit",
                      marginBottom: 10,
                    }}
                  >
                    <Search size={18} />
                    {justSignedUpAsHost
                      ? "Create Your First Listing"
                      : role === "host"
                      ? "Go to Host Dashboard"
                      : "Start Finding Spaces"}
                  </button>

                  <button
                    type="button"
                    onClick={() => navigate("/")}
                    style={{
                      width: "100%",
                      height: 52,
                      background: "white",
                      color: COLORS.navy,
                      border: `1.5px solid ${COLORS.border}`,
                      borderRadius: 10,
                      fontSize: 15,
                      fontWeight: 700,
                      cursor: "pointer",
                      fontFamily: "inherit",
                    }}
                  >
                    Explore Homepage
                  </button>
                </div>
              ) : null}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
