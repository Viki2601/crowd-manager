'use client';
import { login } from "@/lib/api";
import Eye from "@/ui/icons/Eye";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function LoginPage() {
    const router = useRouter();
    const [email, setEmail] = useState("");
    const [emailTouched, setEmailTouched] = useState(false);
    const [emailError, setEmailError] = useState("");
    const [password, setPassword] = useState("");
    const [show, setShow] = useState(false);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    function handleEmailChange(event) {
        const input = event.currentTarget;
        setEmail(input.value);
        setError("");
        if (emailTouched) {
            setEmailError(input.validity.typeMismatch ? "Enter a valid email address." : "");
        }
    }

    function handleEmailBlur(event) {
        const input = event.currentTarget;
        setEmailTouched(true);
        setEmailError(input.validity.typeMismatch ? "Enter a valid email address." : "");
    }

    async function onSubmit(e) {
        e.preventDefault();
        setError("");
        setLoading(true);
        try {
            await login(email, password);
            router.replace("/overview");
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    return (
        <main className="relative flex min-h-screen items-center overflow-hidden bg-cover bg-center px-4 py-8 sm:px-6 lg:px-0" style={{ backgroundImage: "url(/LoginBG.png)" }}>
            <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(15,23,42,0.28)_0%,rgba(15,23,42,0.12)_48%,rgba(15,23,42,0.04)_100%)]" />
            <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-col items-center justify-center gap-8 sm:px-4 lg:flex-row lg:justify-between lg:gap-10">
                <h1 className="text-center text-3xl font-semibold leading-tight text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.35)] sm:text-4xl lg:text-left">Welcome to the <br /> Crowd Management System</h1>

                <form onSubmit={onSubmit} className="w-full max-w-96 overflow-hidden rounded-lg bg-white shadow-xl">
                    <div className="bg-brand-dark h-28 flex items-center justify-center">
                        <Image src="/Backgroundlogin.svg" alt="Kloudspot" width={2000} height={2000} priority className="w-full h-full" />
                    </div>
                    <div className="p-6 space-y-4">
                        <div className="relative">
                            <input id="login" type="email" autoComplete="username" placeholder=" " value={email} onChange={handleEmailChange} onBlur={handleEmailBlur} aria-invalid={Boolean(emailError)} aria-describedby={emailError ? "email-error" : undefined} required className="peer w-full rounded border px-3 py-2 text-sm outline-none focus:border-brand" />
                            <label htmlFor="login" className="pointer-events-none absolute left-3 -top-2 bg-white px-1 text-xs text-gray-500 transition-all peer-placeholder-shown:top-2.5 peer-placeholder-shown:bg-transparent peer-placeholder-shown:px-0 peer-placeholder-shown:text-sm peer-placeholder-shown:text-gray-400 peer-focus:-top-2 peer-focus:bg-white peer-focus:px-1 peer-focus:text-xs peer-focus:text-brand">
                                Log In *
                            </label>
                            {emailError && <p id="email-error" role="alert" className="mt-1 text-xs text-red-600">{emailError}</p>}
                        </div>
                        <div className="relative flex rounded border focus-within:border-brand">
                            <input id="password" type={show ? "text" : "password"} autoComplete="current-password" placeholder=" " value={password} onChange={(e) => setPassword(e.target.value)} required className="peer min-w-0 flex-1 rounded bg-transparent px-3 py-2 text-sm outline-none" />
                            <label htmlFor="password" className="pointer-events-none absolute left-3 -top-2 bg-white px-1 text-xs text-gray-500 transition-all peer-placeholder-shown:top-2.5 peer-placeholder-shown:bg-transparent peer-placeholder-shown:px-0 peer-placeholder-shown:text-sm peer-placeholder-shown:text-gray-400 peer-focus:-top-2 peer-focus:bg-white peer-focus:px-1 peer-focus:text-xs peer-focus:text-brand">
                                Password *
                            </label>

                            <button type="button" onClick={() => setShow(!show)} className="px-3 text-xs text-gray-500" aria-label={show ? "Hide password" : "Show password"}>
                                <Eye size={20} slash={!show} color="#6B7280" className="cursor-pointer" />
                            </button>
                        </div>
                        {error && <p className="text-xs text-red-600">{error}</p>}
                        <button disabled={loading} className="w-full bg-brand text-white py-2 cursor-pointer rounded text-sm disabled:opacity-60">
                            {loading ? "Signing in..." : "Login"}
                        </button>
                    </div>
                </form>
            </div>
        </main>
    )
}