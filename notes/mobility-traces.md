# Can a few known locations single out one person's movements after names are removed?

## Whose privacy is at stake?

Suppose a mobile carrier removes subscribers' names and shares a location history for each person. Someone receiving the records might already know where a subscriber was on a few occasions. If only one history matches those places and times, the recipient could learn where else that subscriber went.

## What did the research find?

In 2013, de Montjoye and colleagues analyzed 15 months of mobile phone records from about 1.5 million people. They randomly sampled 2,500 location histories and picked four recorded observations at random from each. Each observation paired a cell tower with a one-hour window. For about 95% of the sampled histories, only one history in the full dataset matched all four observations. Estimating how often someone could attach a real name to a history would also require knowing how accurate their outside information was. [Original study, Figure 2B and Methods](https://pmc.ncbi.nlm.nih.gov/articles/PMC3607247/)

## When do the findings apply?

When a carrier records location only during calls or texts, the record reflects both where people travel and when they use their phones. In a 2019 follow-up study, researchers estimated people's movements during the gaps between phone events. With those gaps filled in, fewer histories had a unique match given a handful of observations. Before applying the earlier estimate to another service, consider what causes that service to record a location. [Follow-up study, Section 7.2 and Figure 10](https://doi.org/10.1140/epjds/s13688-019-0206-8)

## What design choice does this raise?

If a mobile app reports a failed location lookup, which details does the developer need to diagnose the failure? Start with an error code and the app version. Before adding coordinates or a precise timestamp, identify a debugging question that actually needs that detail. Then consider what a sequence of those reports could reveal about the same device over time.

[Back to research notes](../README.md)
