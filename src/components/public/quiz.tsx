"use client"
import { useReady } from "../ui/use-ready"
import { useState } from "react"
import { motion, useReducedMotion } from "framer-motion"
import { ArrowLeft, ArrowRight, Check, RotateCcw } from "lucide-react"
import { matchProperties } from "@/lib/search"
import { propertyTypes, type Matching, type Property } from "@/lib/domain"
import { money } from "@/lib/utils"
import { Button } from "../ui/button"
import { Photo } from "../ui/media"
import { PropertyGrid } from "./card"
import { RequestForm } from "./request-form"

const questions = [
  "Where would you like to live?",
  "What’s your maximum budget?",
  "What kind of property suits you?",
  "How many bedrooms do you need?",
  "Which amenities matter to you?",
  "When do you plan to buy?",
  "How do you plan to finance it?",
]
const initial: Matching = {
  location: "",
  budget: 0,
  type: "",
  bedrooms: 0,
  amenities: [],
  timeline: "Still exploring",
  financing: "Undecided",
}
export function Quiz({ homes, demo, image }: { homes: Property[]; demo: boolean; image?: string }) {
  const ready = useReady()
  const reduced = useReducedMotion()
  const [step, advance] = useState(0)
  const [answer, setAnswer] = useState(initial)
  const locations = Array.from(new Set(homes.flatMap((p) => [p.province, p.city]))).sort()
  const amenities = Array.from(new Set(homes.flatMap((p) => p.amenities))).sort()
  const { exact, results } = matchProperties(homes, answer)
  function oneOf(field: "timeline" | "financing" | "type", items: string[]) {
    return (
      <div className="choice-list">
        {items.map((v) => (
          <button
            key={v}
            type="button"
            onClick={() => setAnswer({ ...answer, [field]: v })}
            aria-pressed={answer[field] === v}
          >
            {v || "Any property type"}
            {answer[field] === v && <Check size={18} />}
          </button>
        ))}
      </div>
    )
  }
  if (step === questions.length)
    return (
      <div className="quiz-results">
        <div className="section-row">
          <h1>
            {exact
              ? "Your property matches"
              : results.length
                ? "Closest matches"
                : "Let’s find your property"}
          </h1>
          <button className="plain-action" onClick={() => advance(0)}>
            <RotateCcw size={17} />
            Edit preferences
          </button>
        </div>
        <p className="muted">
          {[
            answer.location || "Any location",
            answer.budget ? "Up to " + money(answer.budget) : "Open budget",
            answer.type || "All types",
            answer.bedrooms ? answer.bedrooms + "+ bedrooms" : "",
            ...answer.amenities,
            answer.timeline,
            answer.financing,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
        {!exact && !!results.length && (
          <p className="note">
            No current listing meets every preference. These properties match the most important criteria.
          </p>
        )}
        <PropertyGrid properties={results.map((v) => v.property)} />
        {!exact &&
          results.map((row) => (
            <p key={row.property.id} className="note">
              {row.property.title} differs on {row.missing.join(", ").toLowerCase()}.
            </p>
          ))}
        <div className="panel quiz-send">
          <div>
            <h2>Get a personal shortlist</h2>
            <p>Share these preferences with your broker to discuss other options and financing.</p>
          </div>
          <RequestForm action="match" match={answer} demo={demo} />
        </div>
      </div>
    )
  return (
    <section className="quiz">
      <div className="quiz-photo">
        <Photo priority src={image} alt="" sizes="(min-width: 760px) 35vw, 100vw" />
        <h1>Find My Ideal Property</h1>
      </div>
      <div className="quiz-body" inert={!ready}>
        <div className="progress-label">
          Question {step + 1} of {questions.length}
          <progress max={questions.length} value={step + 1} />
        </div>
        <motion.div
          key={step}
          initial={reduced || !step ? false : { x: 8 }}
          animate={{ x: 0 }}
          transition={{ duration: 0.2 }}
        >
          <h2>{questions[step]}</h2>
          {step === 0 && (
            <label className="field">
              Preferred location
              <select
                value={answer.location}
                onChange={(e) => setAnswer({ ...answer, location: e.target.value })}
              >
                <option value="">Anywhere in the Philippines</option>
                {locations.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
          )}
          {step === 1 && (
            <>
              <label className="field">
                Maximum price (₱)
                <input
                  type="number"
                  min="0"
                  max={1e12}
                  placeholder="Leave blank if flexible"
                  value={answer.budget || ""}
                  onChange={(e) =>
                    setAnswer({ ...answer, budget: Math.min(1e12, Math.max(0, +e.target.value)) })
                  }
                />
              </label>
              <div className="choice-list mt-4">
                {[5000000, 10000000, 15000000, 25000000, 50000000, 0].map((v) => (
                  <button
                    key={v}
                    aria-pressed={answer.budget === v}
                    onClick={() => setAnswer({ ...answer, budget: v })}
                  >
                    {v ? money(v) : "Flexible"}
                  </button>
                ))}
              </div>
            </>
          )}
          {step === 2 && oneOf("type", ["", ...propertyTypes])}
          {step === 3 && (
            <div className="choice-list">
              {[0, 1, 2, 3, 4, 5].map((v) => (
                <button
                  key={v}
                  aria-pressed={answer.bedrooms === v}
                  onClick={() => setAnswer({ ...answer, bedrooms: v })}
                >
                  {v ? v + "+ bedrooms" : "No minimum"}
                </button>
              ))}
            </div>
          )}
          {step === 4 && (
            <div className="amenities-checks">
              {amenities.map((v) => (
                <label className="check" key={v}>
                  <input
                    type="checkbox"
                    checked={answer.amenities.includes(v)}
                    onChange={(e) =>
                      setAnswer({
                        ...answer,
                        amenities: e.target.checked
                          ? [...answer.amenities, v]
                          : answer.amenities.filter((a) => a !== v),
                      })
                    }
                  />
                  {v}
                </label>
              ))}
            </div>
          )}
          {step === 5 &&
            oneOf("timeline", ["Within 3 months", "3 to 6 months", "6 to 12 months", "Still exploring"])}
          {step === 6 &&
            oneOf("financing", [
              "Cash",
              "Bank loan",
              "Pag-IBIG financing",
              "In-house financing",
              "Undecided",
            ])}
        </motion.div>
        <div className="quiz-actions">
          <Button variant="ghost" disabled={!step} onClick={() => advance(step - 1)}>
            <ArrowLeft /> Back
          </Button>
          <Button onClick={() => advance(step + 1)}>
            {step === 6 ? "See matches" : "Continue"} <ArrowRight />
          </Button>
        </div>
      </div>
    </section>
  )
}
