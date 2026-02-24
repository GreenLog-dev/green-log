"use client"

export default function HomePage() {
  if (typeof window !== "undefined") {
    window.location.replace("/")
  }
  return null
}
