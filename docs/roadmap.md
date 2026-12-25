# Roadmap

Nothing on this page is implemented unless marked as done. Order and scope may change.

## Hackathon plan

Each day's work is committed when it is built and tested. Unfinished work moves to the next day.

**25 December: secure foundation**

- [x] Repair PDF import and add browser tests
- [x] Access code, rate limits and daily cap for hosted AI
- [x] Cloudflare Workers configuration
- [x] Verify Saaras v4 and Sarvam 105B with real requests
- [ ] Verify spoken estimates with real requests
- [ ] First live deployment

**26 December: print desk UI**

- [ ] Make voice ordering the clear first action
- [ ] Highlight what will change before an order is applied
- [ ] Clearer colour and B&W control, and a shorter first screen on phones

**27 December: shop pricing and languages**

- [ ] Remember shop rates on the device
- [ ] Rates for paper and larger orders, based on how shops really charge
- [ ] More Hindi and Marathi quick commands
- [ ] Fix plan errors found with real Hindi, Marathi and mixed orders

**28 December: PDF quality**

- [ ] Sharper export, with file size and memory checks
- [ ] True greyscale for B&W pages
- [ ] Print test pages on a real printer

**29 December: final testing**

- [ ] Firefox, Safari and phone checks, keyboard and accessibility review
- [ ] Full order on the live site, then final documentation and screenshots

## Later

- [ ] Try real orders with a local print shop over several days
- [ ] Detect near-duplicates such as re-scans
- [ ] More paper sizes

## Exploring

- [ ] Receive orders from messaging apps
- [ ] Send jobs to a print queue

## Done

- [x] Page lineup, duplex layout, estimate, PDF export and job ticket
- [x] Validated AI plans with operator confirmation
- [x] Browser tests for complete orders
