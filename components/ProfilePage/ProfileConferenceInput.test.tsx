import "@testing-library/jest-dom"
import { render, screen } from "@testing-library/react"
import type { ConferenceTestimony } from "components/db"
import { ProfileConferenceInput } from "./ProfileConferenceInput"

jest.mock("next-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, opts?: Record<string, unknown>) =>
      opts && Object.keys(opts).length
        ? `${key} ${Object.values(opts).join(" ")}`
        : key,
    i18n: { language: "en" }
  })
}))

let mockUser: { uid: string } | undefined
jest.mock("components/auth", () => ({ useAuth: () => ({ user: mockUser }) }))

// What the profile's author has filed, as the hook reads it.
let mockState: {
  items: ConferenceTestimony[]
  parents: Map<string, ConferenceTestimony>
  loading: boolean
}
jest.mock("components/db", () => ({
  useAuthorConferenceInput: () => mockState,
  usePublicProfile: () => ({ result: undefined })
}))

// The conferences that could be read, by id.
const mockConferences = new Map<
  string,
  { title: string; name?: string; status?: string }
>()
jest.mock("components/db/conferences", () => ({
  getConference: async (_court: number, id: string) => mockConferences.get(id)
}))

// jsdom has none of these, and the card and the clamp watch their width.
class Observer {
  observe() {}
  unobserve() {}
  disconnect() {}
}
Object.assign(global, { ResizeObserver: Observer })

const entry = (
  n: number,
  overrides: Partial<ConferenceTestimony> = {}
): ConferenceTestimony =>
  ({
    id: `t${n}`,
    authorUid: `u${n}`,
    authorDisplayName: `Author ${n}`,
    fullName: `Author ${n}`,
    authorRole: "user",
    position: "passSomething",
    content: `Words ${n}`,
    court: 194,
    conferenceId: `conf${n}`,
    billTitle: `Bill ${n}`,
    publishedAt: { toDate: () => new Date(2026, 9, n) },
    ...overrides
  } as unknown as ConferenceTestimony)

const mount = (state: Partial<typeof mockState>) => {
  mockState = {
    items: [],
    parents: new Map(),
    loading: false,
    ...state
  }
  return render(<ProfileConferenceInput uid="u1" />)
}

describe("ProfileConferenceInput", () => {
  beforeEach(() => {
    mockConferences.clear()
    mockUser = undefined
  })

  it("says so when the author has filed nothing", () => {
    mount({})
    expect(screen.getByText("conferenceInput.empty")).toBeInTheDocument()
  })

  it("shows nothing while loading", () => {
    mount({ loading: true })
    expect(screen.queryByText("conferenceInput.empty")).not.toBeInTheDocument()
  })

  it("puts each input under its conference, linked to the conference's input", async () => {
    mockConferences.set("conf1", {
      title: "An Act relative to phones",
      name: "Phone-Free Schools"
    })
    mount({ items: [entry(1)] })
    expect(
      await screen.findByRole("link", { name: "Phone-Free Schools" })
    ).toHaveAttribute("href", "/conferences/194/conf1#input")
    expect(screen.getAllByText("Words 1").length).toBeGreaterThan(0)
    expect(screen.getByText("conferenceInput.summary 1")).toBeInTheDocument()
  })

  it("uses the conference's title where it has no name", async () => {
    mockConferences.set("conf1", { title: "An Act relative to phones" })
    mount({ items: [entry(1)] })
    expect(
      await screen.findByRole("link", { name: "An Act relative to phones" })
    ).toBeInTheDocument()
  })

  it("falls back to the bill's title for a conference it could not read", () => {
    mount({ items: [entry(1)] })
    expect(screen.getByRole("link", { name: "Bill 1" })).toBeInTheDocument()
  })

  it("offers the reader's own input to edit on its conference while it takes input", async () => {
    mockUser = { uid: "u1" }
    mockConferences.set("conf1", { title: "Phones", status: "appointed" })
    mount({ items: [entry(1)] })
    expect(
      await screen.findByRole("link", { name: "conferenceInput.edit" })
    ).toHaveAttribute("href", "/conferences/194/conf1?edit=1")
  })

  it("offers no edit on a closed conference", async () => {
    mockUser = { uid: "u1" }
    mockConferences.set("conf1", { title: "Phones", status: "reportFiled" })
    mount({ items: [entry(1)] })
    await screen.findByRole("link", { name: "Phones" })
    expect(
      screen.queryByRole("link", { name: "conferenceInput.edit" })
    ).not.toBeInTheDocument()
  })

  it("offers no edit on someone else's input", async () => {
    mockUser = { uid: "u2" }
    mockConferences.set("conf1", { title: "Phones", status: "appointed" })
    mount({ items: [entry(1)] })
    await screen.findByRole("link", { name: "Phones" })
    expect(
      screen.queryByRole("link", { name: "conferenceInput.edit" })
    ).not.toBeInTheDocument()
  })

  it("names the input a cosign cosigns, which opens its conference", () => {
    const parent = entry(2, { authorUid: "u2", fullName: "Sam Okafor" })
    mount({
      items: [
        entry(1, {
          conferenceId: "conf2",
          cosignOfId: "t2",
          cosignOfAuthorUid: "u2"
        })
      ],
      parents: new Map([["t2", parent]])
    })
    expect(screen.getByRole("link", { name: "Sam Okafor" })).toHaveAttribute(
      "href",
      "/conferences/194/conf2#input"
    )
  })

  it("shows a cosign's position, and says so when it has no words", () => {
    mount({
      items: [entry(1, { cosignOfId: "t2", content: "" })],
      parents: new Map([["t2", entry(2)]])
    })
    expect(
      screen.getByText("input.position.passSomething.short")
    ).toBeInTheDocument()
    expect(screen.getByText("input.cosign_no_words")).toBeInTheDocument()
  })
})
