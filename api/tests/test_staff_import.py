"""Parsing rules of tools/staff_import.py (the HR staff list importer)."""
import importlib.util
import sys
from datetime import date
from pathlib import Path

_spec = importlib.util.spec_from_file_location("staff_import", Path(__file__).resolve().parents[2] / "tools" / "staff_import.py")
si = importlib.util.module_from_spec(_spec)
sys.modules["staff_import"] = si
_spec.loader.exec_module(si)


def test_dates_without_day_use_the_first():
    assert si.parse_date("01st Sept, 2016") == date(2016, 9, 1)
    assert si.parse_date("April, 2026") == date(2026, 4, 1)
    assert si.parse_date("30th , June, 2010") == date(2010, 6, 30)
    assert si.parse_date("10st Jan, 2026") == date(2026, 1, 10)
    assert si.parse_date("02th June, 2025") == date(2025, 6, 2)
    assert si.parse_date("01 Nov, 2011") == date(2011, 11, 1)
    assert si.parse_date("NONE") is None
    assert si.parse_date("") is None


def test_phone_numbers_are_normalised():
    assert si.phone("0788308183") == "250788308183"
    assert si.phone("788769691") == "250788769691"
    assert si.phone("+250 788 308 183") == "250788308183"
    assert si.phone("12345") is None


def test_positions_map_to_seats():
    assert si.canon_of("DHR - Director HR") == "dhr"
    assert si.canon_of("Ag. Director of Finance") == "dfin"
    assert si.canon_of("D – Driver") == "driver"
    assert si.canon_of("PSF Health Scheme Accountant") == "hs_acc"
    assert si.canon_of(" Accountant for Entrepreneurs Desk") == "ed_acc"
    assert si.canon_of("HTC - Head of Trade Cluster") == "h_tradecl"
    assert si.canon_of("Head of Membership Operations and Golden Circle Coordination") == "h_member"
    assert si.canon_of("Deputy Chief Executive Officer") == "dceo"
    assert si.canon_of("Chief Executive Officer") == "ceo"
    assert si.canon_of("Something unknown") is None


def test_names_and_education():
    assert si.split_name("Felix MUTAGOMA") == ("Felix", "MUTAGOMA")
    assert si.split_name("NZAYISENGA Jean") == ("Jean", "NZAYISENGA")
    assert si.split_name("ALBERT MUGISHA") == ("Albert", "MUGISHA")
    assert si.education("B.Sc. in Economics | M.Sc. in Project Management") == [
        ("bachelor", "B.Sc. in Economics", "completed"), ("masters", "M.Sc. in Project Management", "completed")]
    assert si.education("MBA  In Finance | Ongoing") == [("masters", "MBA  In Finance", "ongoing")]
    assert si.education("Bachelor in Human and Social Science | Regional Development") == [
        ("bachelor", "Bachelor in Human and Social Science, Regional Development", "completed")]
    assert si.name_key("Théoneste", "NTAGENGERWA") == si.name_key("Theoneste", "Ntagengerwa")
    assert si.letters_key("Aulerie", "MUKABALISA") == si.letters_key("Aurelie", "Mukabalisa")
