"use client"

import { Clock, Cloud, Wind } from "lucide-react"
import { useState, useEffect } from "react"

interface HeaderWithWeatherProps {
  courseName: string
  golfName?: string | null
  clubId?: string | null
  clubLogoUrl?: string | null
}

export function HeaderWithWeather({ courseName, golfName, clubId, clubLogoUrl }: HeaderWithWeatherProps) {
  const [currentTime, setCurrentTime] = useState(new Date())
  const [weather, setWeather] = useState<{ temperature: number | null; wind: number | null }>({
    temperature: null,
    wind: null,
  })

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date())
    }, 1000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!clubId) return
    fetch(`/api/weather?club_id=${clubId}`)
      .then((r) => r.json())
      .then((d) => setWeather({ temperature: d.temperature, wind: d.wind }))
      .catch(() => {})
  }, [clubId])

  return (
    <div className="sticky top-0 z-40 flex items-center justify-between bg-slate-50/80 px-8 py-4 shadow-sm backdrop-blur-md">
      <div className="flex items-center gap-3 min-w-0">
        {clubLogoUrl ? (
          <div className="h-10 w-10 rounded-full border border-white/20 bg-white/60 shadow-sm backdrop-blur-md overflow-hidden flex items-center justify-center flex-shrink-0">
            <img
              src={clubLogoUrl}
              alt="Logo du golf"
              className="h-full w-full object-contain p-1.5"
              loading="lazy"
              referrerPolicy="no-referrer"
            />
          </div>
        ) : null}
        <h1 className="min-w-0 text-[22px] leading-tight font-semibold tracking-[-0.015em] text-slate-900 truncate">
          {golfName
            ? `${golfName} – ${courseName}`
            : courseName === "État Global du Domaine"
              ? courseName
              : `Exploitation Terrain - ${courseName}`}
        </h1>
      </div>
      
      <div className="flex items-center gap-6">
        {/* Horloge */}
        <div className="flex items-center gap-2 text-sm text-slate-600">
          <Clock className="h-4 w-4" />
          <span className="font-medium">
            {currentTime.toLocaleTimeString("fr-FR", {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </span>
        </div>

        {/* Météo */}
        {(weather.temperature != null || weather.wind != null) && (
          <div className="flex items-center gap-4 rounded-2xl border border-white/20 bg-white/55 px-4 py-2 shadow-sm backdrop-blur-md">
            {weather.temperature != null && (
              <>
                <div className="flex items-center gap-2">
                  <Cloud className="h-4 w-4 text-slate-500" />
                  <span className="text-sm font-medium text-slate-700">
                    {Math.round(weather.temperature)}°C
                  </span>
                </div>
                {weather.wind != null && <div className="h-4 w-px bg-slate-300" />}
              </>
            )}
            {weather.wind != null && (
              <div className="flex items-center gap-2">
                <Wind className="h-4 w-4 text-slate-600" />
                <span className="text-sm font-medium text-slate-700">
                  {Math.round(weather.wind)} km/h
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

