import Section from "@/components/common/Section";
import Button from "@/components/common/Button";
import Icon from "@/components/common/Icon";
import { SITE } from "@/config/site";
import "./CTABanner.css";

export default function CTABanner() {
  return (
    <Section padding="default">
      <div className="ctab">
        <div className="ctab__text">
          <h2>Join the businesses shaping Rwanda's economic future.</h2>
          <p>
            Become a PSF member today and access advocacy, training, B2B
            opportunities, and exclusive resources.
          </p>
          <p className="ctab__reach">
            Questions? Call <a href={`tel:${SITE.contact.tollFree}`}>{SITE.contact.tollFree}</a>, free from any Rwandan network
            {SITE.features.ussd ? (
              <>
                , or dial <a href={`tel:${encodeURIComponent(SITE.contact.ussd)}`}>{SITE.contact.ussd}</a> without internet
              </>
            ) : null}
            .
          </p>
        </div>
        <div className="ctab__actions">
          <Button
            href={SITE.apply.href}
            external={SITE.apply.external}
            variant="orange"
            size="lg"
            iconRight={SITE.apply.external ? <Icon name="arrowUpRight" size={18} /> : undefined}
          >
            Apply for membership
          </Button>
          <Button href="/contact" variant="outline" size="lg">
            Schedule a call
          </Button>
        </div>
      </div>
    </Section>
  );
}
