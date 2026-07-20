def check_compliance(person_data: dict) -> dict:
    """Check a person's PPE compliance.

    Expects person_data to contain boolean keys: helmet_present, ifr_present, boots_present
    Returns dict: { 'status':..., 'missing_items': [...] }
    """
    missing = []
    if not person_data.get('helmet_present', False):
        missing.append('Hard_hat')
    if not person_data.get('ifr_present', False):
        missing.append('IFR_suit')
    if not person_data.get('boots_present', False):
        missing.append('Safety_boots')

    if len(missing) == 0:
        status = 'PPE COMPLIANT'
    else:
        status = 'RULE VIOLATED'

    return {'status': status, 'missing_items': missing}
