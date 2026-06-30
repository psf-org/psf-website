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
          <h2>Join 3,500+ businesses shaping Rwanda's economic future.</h2>
          <p>
            Become a PSF member today and access advocacy, training, B2B
            opportunities, and exclusive resources.
          </p>
        </div>
        <div className="ctab__actions">
          <Button
            href={SITE.membersUrl}
            external
            variant="orange"
            size="lg"
            iconRight={<Icon name="arrowUpRight" size={18} />}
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
