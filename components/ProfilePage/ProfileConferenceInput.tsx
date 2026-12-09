import { Card as MapleCard } from "components/Card"
import { useAuth } from "components/auth"
import { ClampedText } from "components/conference/input/ClampedText"
import { NoWords, PositionChip } from "components/conference/input/Entry"
import { nameOf } from "components/conference/input/accounts"
import { conferenceName } from "components/conference/types"
import { ConferenceTestimony, useAuthorConferenceInput } from "components/db"
import { getConference } from "components/db/conferences"
import { Internal, maple } from "components/links"
import { NoResults } from "components/search/NoResults"
import { Head } from "components/TestimonyCard/ViewTestimony"
import { takesTestimony } from "functions/src/shared"
import { useTranslation } from "next-i18next"
import { useAsync } from "react-async-hook"
import { Card as BootstrapCard, Stack } from "react-bootstrap"
import Image from "react-bootstrap/Image"
import styled from "styled-components"

const conferenceHref = (x: ConferenceTestimony) =>
  `${maple.conference({ court: x.court, id: x.conferenceId! })}#input`

/** A profile's input on conference committees, in the profile page's card
 * (as its Testimonies). */
export function ProfileConferenceInput({
  uid,
  isOrg,
  className
}: {
  uid: string
  isOrg?: boolean
  className?: string
}) {
  const { t } = useTranslation("profile")
  return (
    <MapleCard
      className={`${className ?? ""} bg-white`}
      headerElement={
        <Head>
          {t(isOrg ? "conferenceInput.orgHeader" : "conferenceInput.header")}
        </Head>
      }
      body={
        <BootstrapCard.Body>
          <ConferenceInputList uid={uid} />
        </BootstrapCard.Body>
      }
    />
  )
}

/** A profile's input on conference committees, laid out as the profile's
 * testimonies are: each under the conference it was filed on, with its
 * position and words. A cosign names the input it cosigns, which opens that
 * conference. The reader's own can be edited, on the conference page, while
 * it takes input. */
export function ConferenceInputList({ uid }: { uid: string }) {
  const { t } = useTranslation("profile")
  const { user } = useAuth()
  const { items, parents, loading } = useAuthorConferenceInput(uid)

  if (loading) return null
  if (items.length === 0)
    return <NoResults>{t("conferenceInput.empty")}</NoResults>
  return (
    <>
      <Summary>{t("conferenceInput.summary", { count: items.length })}</Summary>
      {items.map(x => (
        <Item
          key={x.id}
          testimony={x}
          parent={x.cosignOfId ? parents.get(x.cosignOfId) : undefined}
          own={x.authorUid === user?.uid}
        />
      ))}
    </>
  )
}

/** One input as a profile's testimony is drawn (TestimonyItem with
 * BillInfoHeader): the conference's name (the bill's title until it is read,
 * or if it cannot be), linked to its input, and the position beside it; on a
 * cosign, the input it cosigns; the date, the words, and the reader's own
 * with a way to edit it while the conference takes input. */
function Item({
  testimony: x,
  parent,
  own
}: {
  testimony: ConferenceTestimony
  parent?: ConferenceTestimony
  own: boolean
}) {
  const { t } = useTranslation("profile")
  const { t: tc } = useTranslation("conferences")
  const conference = useAsync(getConference, [x.court, x.conferenceId!]).result
  return (
    <div className="py-3 px-2 border-bottom border-2">
      <Stack gap={1}>
        <div className="d-flex flex-wrap align-items-center gap-2">
          <h4 className="mt-0 mb-0">
            <Internal className="text-decoration-none" href={conferenceHref(x)}>
              {(conference && conferenceName(conference)) || x.billTitle}
            </Internal>
          </h4>
          <PositionChip position={x.position} />
          <p className="mb-0 ms-auto">
            {x.publishedAt.toDate().toLocaleDateString()}
          </p>
        </div>
        {parent && (
          <p className="mb-0">
            {t("conferenceInput.cosigned")}{" "}
            <Internal href={conferenceHref(parent)}>{nameOf(parent)}</Internal>
          </p>
        )}
        <div className="mt-2">
          {x.cosignOfId && !x.content ? (
            <NoWords $small={false} $plain>
              {tc("input.cosign_no_words")}
            </NoWords>
          ) : (
            <ClampedText text={x.content} plain />
          )}
        </div>
        {own && conference && takesTestimony(conference) && (
          <div>
            <Internal
              className="text-decoration-none text-secondary"
              href={maple.conference({
                court: x.court,
                id: x.conferenceId!,
                edit: true
              })}
            >
              {t("conferenceInput.edit")}
              <Image
                className="px-2"
                src="/edit-testimony.svg"
                alt=""
                height={40}
                width={40}
              />
            </Internal>
          </div>
        )}
      </Stack>
    </div>
  )
}

const Summary = styled.p`
  margin-bottom: 1rem;
`
