import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import Button from "@/components/common/Button";
import Icon from "@/components/common/Icon";
import "../Booking.css";
import { redirect } from "next/navigation";

export const metadata = {
  title: "Book Appointment",
  description:
    "Schedule B2B, B2G, G2B, or G2G meetings with PSF or PSF members.",
};

export default function BookingAppointmentRedirect() {
  redirect("/connect");
}
