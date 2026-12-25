# Security Specification & Payload TDD — WildTrail Outdoor

## 1. Data Invariants

1. **Public Catalog, Privileged Inventory**: `products` are readable by any visitor (`active == true` or staff), while creating, modifying, or deleting products requires a verified `admin` or a `staff` user with `canManageProducts == true`.
2. **PII Isolation (`users`)**: User documents contain email, phone, and shipping address. Only the owning user (`request.auth.uid == userId`) or an `admin` / `canManageUsers` staff can read them. Self-registration MUST force `role == 'customer'` and never allow self-escalation to `'staff'` or `'admin'`.
3. **RBAC Authority (`staffRoles`)**: Only verified `admin` users (or the bootstrapped admin email with `email_verified == true`) can create, edit, or delete `staffRoles` entries.
4. **Verified Checkout & Order Integrity**: Orders can only be created by signed-in, email-verified users (`request.auth.token.email_verified == true`), with `userId == request.auth.uid`, initial `status == 'pending'`, `totalAmount >= 0`, and server-enforced `createdAt == request.time`.
5. **Master Gate on Order Line Items**: Subcollection `/orders/{orderId}/items/{itemId}` strictly checks `get(/databases/$(database)/documents/orders/$(orderId)).data.userId == request.auth.uid` (on create/read) or `isStaff()` (on read).
6. **Terminal State Locking**: Once an order reaches `'delivered'` or `'cancelled'`, non-admin updates are blocked; customers can only cancel their own order while it is still `'pending'`.
7. **Temporal & ID Hardening**: All document path IDs match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), all strings enforce explicit `.size()` bounds, and all timestamps verify `request.time`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)

1. **Role Self-Escalation on Signup**: `users/{uid}` create payload with `role: "admin"` by a regular customer.
2. **Profile Role Tampering**: `users/{uid}` update payload changing `role` from `"customer"` to `"staff"`.
3. **Unverified Admin Email Spoof**: Request with `token.email == "67219010084@swdtcmail.com"` but `token.email_verified == false`.
4. **Shadow Ghost Field Injection**: `products/{id}` create with an unexpected field `isHiddenDiscount: true` (blocked by `keys().hasOnly`).
5. **PII Cross-User Read**: Customer A calling `get(/users/customerB)` or `list(/users)`.
6. **Cart Hijack**: Customer A writing to `/users/customerB/cartItems/item1`.
7. **Order Ownership Spoofing**: Customer A creating an order with `userId: "customerB"`.
8. **Order Status Shortcutting**: Customer creating an order with `status: "delivered"` or updating their order directly to `"shipped"`.
9. **Terminal State Overwrite**: Customer updating an order whose existing `status` is `"delivered"` back to `"cancelled"`.
10. **Orphaned Order Line Item**: Creating `/orders/nonexistent_order/items/item1` without a valid parent order owned by `request.auth.uid`.
11. **Resource Poisoning / ID Overflow**: Creating a product or order with a 500-character document ID or 50,000-character description string.
12. **Client Timestamp Forgery**: Creating an order with backdated `createdAt` (`2020-01-01T00:00:00Z` != `request.time`).
